import type {
  AnswerRecord,
  CaptchaSecret,
  Difficulty,
  PublicQuestion,
  Question,
  ServerChallenge,
  ServerChallengeMetadata,
  ServerVerifyResponse,
  ServerVerifySubmission,
  TokenStore,
  VerifiedTokenPayload,
  VerifyChallengeRejectReason,
} from "../types";
import { evaluateHumanity } from "../core/evaluator";
import { DEFAULT_POW_DIFFICULTY, verifyProofOfWork } from "../core/pow";
import {
  ALL_QUESTIONS,
  DEFAULT_QUESTION_COUNT,
  resolveQuestionPool,
  sanitizeCustomQuestions,
} from "../questions";

const DEFAULT_CHALLENGE_TTL_MS = 300_000; // 5 minutes
const DEFAULT_TOKEN_TTL_MS = 120_000; // 2 minutes
const DEFAULT_MIN_QUESTION_TIME_MS = 280;
const MECHANICAL_HOLD_DURATION_MS = 1_500;
const MIN_SECRET_BYTES = 16;
const MIN_SECRET_UNIQUE_CHARS = 4;
const TOKEN_PREFIX = "hc_s1";
const GENERIC_FAILURE_MESSAGE = "Verification could not be completed. Please try again.";
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

const MAX_CHALLENGE_ID_LENGTH = 64;
const MAX_SALT_LENGTH = 128;
const MAX_SIGNATURE_LENGTH = 128;
const MAX_IP_HASH_LENGTH = 64;
const MAX_CLIENT_IP_LENGTH = 128;
const MAX_ACTION_LENGTH = 128;
const MAX_HOSTNAME_LENGTH = 253;
const MAX_QUESTION_IDS = 64;
const MAX_QUESTION_ID_LENGTH = 64;
const MAX_OPTION_ID_LENGTH = 64;
const MAX_HONEYPOT_LENGTH = 512;
const MAX_TOKEN_LENGTH = 2048;
const MAX_TOKEN_PAYLOAD_LENGTH = 1536;

export interface CreateChallengeOptions {
  /** Shared HMAC-SHA256 secret key (or `[primarySecret, ...oldSecrets]` for rotation) kept strictly on the server. */
  secret: CaptchaSecret;
  difficulty?: Difficulty;
  questionCount?: number;
  questionIds?: readonly string[];
  /** Optional custom question bank supplied on the server. */
  customQuestions?: readonly Question[];
  /** Leading hex zeros required for SHA-256 Proof-of-Work (0 disables). Defaults to 3. */
  powDifficulty?: number;
  /** Challenge validity window in ms. Defaults to 300000 (5 minutes). */
  challengeTtlMs?: number;
  /** Disables random chaos failures during server-side evaluation. Defaults to true. */
  fairMode?: boolean;
  /** Enforces the 1.5s interactive patience hold check on both client and server timing. Defaults to false. */
  mechanicalCheck?: boolean;
  /** Replaces static public option IDs with per-challenge HMAC-derived tokens. Defaults to true. */
  obfuscateOptionIds?: boolean;
  /** Optional action label (e.g., "signup", "login") bound into the challenge and issued token. */
  action?: string;
  /** Optional trusted relying-party hostname (e.g., "example.com") bound into the challenge and issued token. */
  hostname?: string;
  /** Optional visitor IP address bound via truncated HMAC (no raw IP stored) into the challenge and token. */
  clientIp?: string;
}

export interface VerifyChallengeOptions {
  /** Shared HMAC-SHA256 secret key (or `[primarySecret, ...oldSecrets]`) matching createChallenge(). */
  secret: CaptchaSecret;
  /** Optional custom question bank matching createChallenge() when custom questions are used. */
  customQuestions?: readonly Question[];
  /** Issued token validity window in ms. Defaults to 120000 (2 minutes). */
  tokenTtlMs?: number;
  /** Minimum average time per question in ms (0 disables speed check). Defaults to 280. */
  minQuestionTimeMs?: number;
  /** Rejects submissions reporting synthetic untrusted DOM events (`untrustedEvents > 0`). Defaults to false. */
  requireTrustedEvents?: boolean;
  /** Atomic store for one graded attempt per challenge. Defaults to an in-process store shared by standalone calls. */
  challengeStore?: TokenStore;
  /** Optional expected action matching the challenge's signed action. */
  expectedAction?: string;
  /** Optional trusted relying-party hostname verified and bound into the issued token. */
  expectedHostname?: string;
  /** Optional visitor IP address verified against the challenge's HMAC IP tag and bound into the issued token. */
  expectedClientIp?: string;
  /** Server-only diagnostic callback invoked with a structured reason whenever verification is rejected. */
  onReject?: (reason: VerifyChallengeRejectReason) => void;
}

export interface VerifyTokenOptions {
  /** Shared HMAC-SHA256 secret key (or `[primarySecret, ...oldSecrets]`) matching verifyChallenge(). */
  secret: CaptchaSecret;
  /** Optional atomic replay-protection store to ensure each token (jti) is accepted only once. */
  store?: TokenStore;
  /** Optional expected hostname bound into the token. */
  expectedHostname?: string;
  /** Optional expected action bound into the token. */
  expectedAction?: string;
  /** Optional visitor IP address verified against the token's HMAC IP tag. */
  expectedClientIp?: string;
}

export interface CreateCaptchaVerifierOptions {
  /** Shared HMAC-SHA256 secret key (or `[primarySecret, ...oldSecrets]`). */
  secret: CaptchaSecret;
  /** Shared atomic store backing both single-use challenges and single-use tokens. Defaults to a new MemoryTokenStore(). */
  store?: TokenStore;
  /** Default server-owned relying-party hostname enforced across createChallenge, verifyChallenge, and verifyToken. */
  hostname?: string;
  /** Default action label enforced across createChallenge, verifyChallenge, and verifyToken. */
  action?: string;
  /** Default custom question bank shared between createChallenge and verifyChallenge. */
  customQuestions?: readonly Question[];
}

export interface CaptchaVerifier {
  readonly store: TokenStore;
  createChallenge(
    options?: Omit<CreateChallengeOptions, "secret"> & { secret?: CaptchaSecret },
  ): Promise<ServerChallenge>;
  verifyChallenge(
    submission: ServerVerifySubmission,
    options?: Omit<VerifyChallengeOptions, "secret"> & { secret?: CaptchaSecret },
  ): Promise<ServerVerifyResponse>;
  verifyToken(
    token: string,
    options?: Omit<VerifyTokenOptions, "secret"> & { secret?: CaptchaSecret },
  ): Promise<VerifiedTokenPayload>;
}

const BUILTIN_QUESTION_LOOKUP = new Map<string, Question>(ALL_QUESTIONS.map((q) => [q.id, q]));
const VALID_DIFFICULTIES = new Set<string>(["random", "easy", "medium", "hard", "impossible"]);
const DEFAULT_MAX_STORE_ENTRIES = 10_000;
const DEFAULT_PRUNE_INTERVAL_MS = 30_000;
const FULL_STORE_PRUNE_INTERVAL_MS = 250;

export interface MemoryTokenStoreOptions {
  /** Maximum entries retained before failing closed, including expired entries awaiting pruning. Defaults to 10000. */
  maxEntries?: number;
  /** Interval in ms between routine expiration sweeps. At-capacity sweeps use a separate 250 ms interval. Defaults to 30000. */
  pruneIntervalMs?: number;
}

function sanitizeDifficulty(value: unknown): Difficulty {
  return typeof value === "string" && VALID_DIFFICULTIES.has(value)
    ? (value as Difficulty)
    : "random";
}

function sanitizeInt(value: unknown, fallback: number, min: number, max?: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  const lower = Math.max(min, Math.floor(value));
  return max !== undefined ? Math.min(max, lower) : lower;
}

/**
 * Normalizes a relying-party hostname to lowercase and strips any optional `:port` suffix
 * (such as `localhost:3000` or `[::1]:8080`) so HTTP `Host` headers match `window.location.hostname`.
 */
export function normalizeHostname(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  let host = value.trim().toLowerCase();
  if (!host || host.length > MAX_HOSTNAME_LENGTH) {
    return undefined;
  }

  if (host.startsWith("[")) {
    const closeIdx = host.indexOf("]");
    if (closeIdx <= 1) {
      return undefined;
    }
    const rest = host.slice(closeIdx + 1);
    if (rest !== "" && !/^:\d{1,5}$/.test(rest)) {
      return undefined;
    }
    host = host.slice(0, closeIdx + 1);
    const inner = host.slice(1, -1);
    if (!/^[0-9a-f:.]+$/.test(inner)) {
      return undefined;
    }
    return host;
  }

  const colonIdx = host.indexOf(":");
  if (colonIdx !== -1) {
    const portPart = host.slice(colonIdx + 1);
    if (!/^\d{1,5}$/.test(portPart)) {
      return undefined;
    }
    host = host.slice(0, colonIdx);
  }

  if (!host || !/^[a-z0-9.-]+$/.test(host) || host.startsWith(".") || host.endsWith(".")) {
    return undefined;
  }
  return host;
}

function normalizeClientIp(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  let ip = value.trim().toLowerCase();
  if (!ip || ip.length > MAX_CLIENT_IP_LENGTH) {
    return undefined;
  }
  if (ip.startsWith("[") && ip.endsWith("]")) {
    ip = ip.slice(1, -1);
  }
  if (ip.startsWith("::ffff:")) {
    const mapped = ip.slice(7);
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(mapped)) {
      ip = mapped;
    }
  }
  if (!/^[0-9a-f:.]+$/.test(ip)) {
    return undefined;
  }
  return ip;
}

/**
 * In-memory atomic replay-protection store with bounded capacity and throttled expiration pruning.
 * Never evicts live unexpired records: if capacity remains full after pruning expired entries,
 * `consume()` fails closed by returning `false`.
 * Suitable for single-instance servers; for multi-region/serverless clusters,
 * pass a Redis (`SET key 1 NX PX ttl`), Upstash, or Cloudflare D1 / Durable Object implementation of `TokenStore`.
 */
export class MemoryTokenStore implements TokenStore {
  private readonly entries = new Map<string, number>();
  private readonly maxEntries: number;
  private readonly pruneIntervalMs: number;
  private lastPrunedAt = -Infinity;

  constructor(options?: MemoryTokenStoreOptions) {
    this.maxEntries = sanitizeInt(options?.maxEntries, DEFAULT_MAX_STORE_ENTRIES, 1);
    this.pruneIntervalMs = sanitizeInt(options?.pruneIntervalMs, DEFAULT_PRUNE_INTERVAL_MS, 0);
  }

  get size(): number {
    return this.entries.size;
  }

  has(id: string): boolean {
    const exp = this.entries.get(id);
    if (exp === undefined) {
      return false;
    }
    if (Date.now() > exp) {
      this.entries.delete(id);
      return false;
    }
    return true;
  }

  consume(id: string, expiresAtMs: number): boolean {
    const now = Date.now();
    if (!Number.isFinite(expiresAtMs) || now > expiresAtMs) {
      return false;
    }

    const existingExp = this.entries.get(id);
    if (existingExp !== undefined) {
      if (now <= existingExp) {
        return false;
      }
      this.entries.delete(id);
    }

    if (this.entries.size >= this.maxEntries) {
      this.maybePrune(FULL_STORE_PRUNE_INTERVAL_MS, now);
      if (this.entries.size >= this.maxEntries) {
        // Fail closed rather than evicting an unexpired record and reopening replay
        return false;
      }
    } else {
      this.maybePrune(this.pruneIntervalMs, now);
    }

    this.entries.set(id, expiresAtMs);
    return true;
  }

  private maybePrune(intervalMs: number, now: number): void {
    if (now - this.lastPrunedAt < intervalMs) {
      return;
    }
    this.lastPrunedAt = now;
    for (const [key, exp] of this.entries) {
      if (now > exp) {
        this.entries.delete(key);
      }
    }
  }
}

const defaultChallengeStore = new MemoryTokenStore();

function getCrypto(): Crypto {
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error("HumanCAPTCHA server requires Web Crypto API (Node 20+, Workers, Deno, Bun).");
  }
  return globalThis.crypto;
}

function randomBase64Url(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  getCrypto().getRandomValues(bytes);
  return encodeBase64Url(bytes);
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(input: string): Uint8Array | null {
  if (!BASE64URL_RE.test(input)) {
    return null;
  }
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function encodeJsonBase64Url(value: unknown): string {
  return encodeBase64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function decodeJsonBase64Url<T>(input: string): T | null {
  const bytes = decodeBase64Url(input);
  if (!bytes) {
    return null;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

function validateSingleSecret(secret: unknown): string {
  if (typeof secret !== "string") {
    throw new Error(
      "HumanCAPTCHA server secret must be at least 16 bytes (32+ random characters recommended, e.g. openssl rand -base64 32).",
    );
  }
  const trimmed = secret.trim();
  const byteLength = new TextEncoder().encode(trimmed).length;
  const uniqueChars = new Set(trimmed).size;
  if (byteLength < MIN_SECRET_BYTES || uniqueChars < MIN_SECRET_UNIQUE_CHARS) {
    throw new Error(
      "HumanCAPTCHA server secret must be at least 16 bytes with sufficient entropy (32+ random characters recommended, e.g. openssl rand -base64 32).",
    );
  }
  return secret;
}

function resolveSecrets(secretInput: CaptchaSecret): [string, ...string[]] {
  if (typeof secretInput === "string") {
    return [validateSingleSecret(secretInput)];
  }
  if (!Array.isArray(secretInput) || secretInput.length === 0) {
    throw new Error("HumanCAPTCHA server secret array must contain at least one valid secret.");
  }
  const validated = secretInput.map((item) => validateSingleSecret(item));
  return [validated[0]!, ...validated.slice(1)];
}

async function signHmac(secret: string, message: string): Promise<string> {
  validateSingleSecret(secret);
  const subtle = getCrypto().subtle;
  const key = await subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuffer = await subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return encodeBase64Url(new Uint8Array(sigBuffer));
}

function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  if (aBytes.length !== bBytes.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < aBytes.length; i += 1) {
    diff |= aBytes[i]! ^ bBytes[i]!;
  }
  return diff === 0;
}

async function findMatchingSecret(
  secrets: readonly [string, ...string[]],
  message: string,
  providedSignature: string,
): Promise<string | null> {
  let matched: string | null = null;
  for (const candidate of secrets) {
    const expectedSig = await signHmac(candidate, message);
    if (constantTimeEqual(expectedSig, providedSignature) && matched === null) {
      matched = candidate;
    }
  }
  return matched;
}

async function deriveIpTag(secret: string, normalizedIp: string): Promise<string> {
  const mac = await signHmac(secret, `ip:${normalizedIp}`);
  return mac.slice(0, 22);
}

async function deriveOptionToken(
  secret: string,
  challengeId: string,
  questionId: string,
  optionId: string,
): Promise<string> {
  const mac = await signHmac(secret, `opt:${challengeId}:${questionId}:${optionId}`);
  return `op_${mac.slice(0, 16)}`;
}

function canonicalChallengeString(meta: Omit<ServerChallengeMetadata, "signature">): string {
  return JSON.stringify([
    meta.challengeId,
    meta.salt,
    meta.powDifficulty,
    meta.difficulty,
    meta.fairMode ? 1 : 0,
    meta.mechanicalCheck ? 1 : 0,
    meta.obfuscateOptionIds === false ? 0 : 1,
    meta.action ?? "",
    meta.hostname ?? "",
    meta.ipHash ?? "",
    meta.questionIds,
    meta.issuedAt,
    meta.expiresAt,
  ]);
}

function shuffleCrypto<T>(items: readonly T[]): T[] {
  const copy = [...items];
  if (copy.length <= 1) {
    return copy;
  }
  const rand = new Uint32Array(copy.length);
  getCrypto().getRandomValues(rand);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = rand[i]! % (i + 1);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

async function toPublicQuestion(
  question: Question,
  secret: string,
  challengeId: string,
  obfuscateOptionIds: boolean,
): Promise<PublicQuestion> {
  const shuffledOptions = shuffleCrypto(question.options);
  const publicOptions = await Promise.all(
    shuffledOptions.map(async (opt) => ({
      id: obfuscateOptionIds
        ? await deriveOptionToken(secret, challengeId, question.id, opt.id)
        : opt.id,
      label: opt.label,
    })),
  );

  return {
    id: question.id,
    category: question.category,
    difficulty: question.difficulty,
    prompt: question.prompt,
    ...(question.image !== undefined ? { image: question.image } : {}),
    ...(question.imageAlt !== undefined ? { imageAlt: question.imageAlt } : {}),
    options: publicOptions,
  };
}

/**
 * Creates a stateless HMAC-SHA256 signed challenge containing randomized questions
 * stripped of scoring weights (`scoreDelta`, `trait`, and `botTrap`), shuffled options with
 * per-challenge HMAC-obfuscated option IDs, and a Proof-of-Work salt.
 */
export async function createChallenge(options: CreateChallengeOptions): Promise<ServerChallenge> {
  const [primarySecret] = resolveSecrets(options.secret);
  const difficulty: Difficulty = sanitizeDifficulty(options.difficulty);
  const fairMode = options.fairMode ?? true;
  const mechanicalCheck = options.mechanicalCheck ?? false;
  const obfuscateOptionIds = options.obfuscateOptionIds ?? true;
  const powDifficulty = sanitizeInt(options.powDifficulty, DEFAULT_POW_DIFFICULTY, 0, 6);
  const ttlMs = sanitizeInt(options.challengeTtlMs, DEFAULT_CHALLENGE_TTL_MS, 10_000);
  const defaultCount = difficulty === "impossible" ? 2 : DEFAULT_QUESTION_COUNT;
  const requestedCount = sanitizeInt(options.questionCount, defaultCount, 1, MAX_QUESTION_IDS);

  const { pool } = resolveQuestionPool(difficulty, options.questionIds, options.customQuestions);
  const picked = shuffleCrypto(pool).slice(0, Math.min(requestedCount, pool.length));
  const questionIds = picked.map((q) => q.id);

  const now = Date.now();
  const challengeId = randomBase64Url(12);
  const salt = randomBase64Url(16);
  const expiresAt = now + ttlMs;
  const rawAction = options.action?.trim();
  const action =
    rawAction && rawAction.length <= MAX_ACTION_LENGTH ? rawAction : undefined;

  let hostname: string | undefined;
  if (options.hostname !== undefined) {
    hostname = normalizeHostname(options.hostname);
    if (!hostname) {
      throw new Error("HumanCAPTCHA server hostname must be a valid non-empty hostname.");
    }
  }

  let ipHash: string | undefined;
  if (options.clientIp !== undefined) {
    const normIp = normalizeClientIp(options.clientIp);
    if (!normIp) {
      throw new Error("HumanCAPTCHA server clientIp must be a valid IPv4 or IPv6 address.");
    }
    ipHash = await deriveIpTag(primarySecret, normIp);
  }

  const unsignedMeta: Omit<ServerChallengeMetadata, "signature"> = {
    challengeId,
    salt,
    powDifficulty,
    difficulty,
    fairMode,
    ...(mechanicalCheck ? { mechanicalCheck: true } : {}),
    ...(!obfuscateOptionIds ? { obfuscateOptionIds: false } : {}),
    ...(action !== undefined ? { action } : {}),
    ...(hostname !== undefined ? { hostname } : {}),
    ...(ipHash !== undefined ? { ipHash } : {}),
    questionIds,
    issuedAt: now,
    expiresAt,
  };

  const signature = await signHmac(primarySecret, canonicalChallengeString(unsignedMeta));
  const publicQuestions = await Promise.all(
    picked.map((q) => toPublicQuestion(q, primarySecret, challengeId, obfuscateOptionIds)),
  );

  return {
    challengeId,
    salt,
    powDifficulty,
    difficulty,
    fairMode,
    ...(mechanicalCheck ? { mechanicalCheck: true } : {}),
    ...(!obfuscateOptionIds ? { obfuscateOptionIds: false } : {}),
    ...(action !== undefined ? { action } : {}),
    ...(hostname !== undefined ? { hostname } : {}),
    ...(ipHash !== undefined ? { ipHash } : {}),
    questions: publicQuestions,
    issuedAt: now,
    expiresAt,
    signature,
  };
}

function failedResponse(reason = GENERIC_FAILURE_MESSAGE): ServerVerifyResponse {
  return {
    verified: false,
    humanityScore: 18.4,
    classification: "Unverified Session",
    traits: [],
    failureReason: reason,
  };
}

function rejectChallenge(
  options: VerifyChallengeOptions,
  reason: VerifyChallengeRejectReason,
  userMessage = GENERIC_FAILURE_MESSAGE,
): ServerVerifyResponse {
  options.onReject?.(reason);
  return failedResponse(userMessage);
}

interface SignedTokenClaims {
  v: 1;
  jti: string;
  iat: number;
  exp: number;
  diff: Difficulty;
  host?: string;
  act?: string;
  iph?: string;
}

function buildQuestionCatalog(customQuestions?: readonly Question[]): Map<string, Question> {
  const sanitizedCustom = sanitizeCustomQuestions(customQuestions);
  if (sanitizedCustom.length === 0) {
    return BUILTIN_QUESTION_LOOKUP;
  }
  const merged = new Map<string, Question>(BUILTIN_QUESTION_LOOKUP);
  for (const q of sanitizedCustom) {
    merged.set(q.id, q);
  }
  return merged;
}

/**
 * Verifies a client challenge submission on the server:
 * 1. Validates strict structural and size bounds before serialization or HMAC.
 * 2. Validates HMAC-SHA256 challenge signature (supporting key rotation), expiry, action, hostname, and optional clientIp.
 * 3. Validates honeypot, trusted events, server wall-clock & client solve timing, SHA-256 Proof-of-Work, and answers.
 * 4. Atomically consumes `chal:${challengeId}` before grading and issues a `hc_s1.*` token only for a pass.
 */
export async function verifyChallenge(
  submission: ServerVerifySubmission,
  options: VerifyChallengeOptions,
): Promise<ServerVerifyResponse> {
  const secrets = resolveSecrets(options.secret);
  const [primarySecret] = secrets;

  if (
    !submission ||
    typeof submission !== "object" ||
    !submission.challenge ||
    typeof submission.challenge !== "object" ||
    !Array.isArray(submission.answers)
  ) {
    return rejectChallenge(options, "invalid_payload");
  }

  const { challenge } = submission;
  if (
    typeof challenge.challengeId !== "string" ||
    challenge.challengeId.length === 0 ||
    challenge.challengeId.length > MAX_CHALLENGE_ID_LENGTH ||
    typeof challenge.salt !== "string" ||
    challenge.salt.length === 0 ||
    challenge.salt.length > MAX_SALT_LENGTH ||
    typeof challenge.signature !== "string" ||
    challenge.signature.length === 0 ||
    challenge.signature.length > MAX_SIGNATURE_LENGTH ||
    !BASE64URL_RE.test(challenge.signature) ||
    typeof challenge.difficulty !== "string" ||
    !VALID_DIFFICULTIES.has(challenge.difficulty) ||
    typeof challenge.fairMode !== "boolean" ||
    (challenge.mechanicalCheck !== undefined && typeof challenge.mechanicalCheck !== "boolean") ||
    (challenge.obfuscateOptionIds !== undefined &&
      typeof challenge.obfuscateOptionIds !== "boolean") ||
    !Number.isInteger(challenge.powDifficulty) ||
    challenge.powDifficulty < 0 ||
    challenge.powDifficulty > 6 ||
    typeof challenge.issuedAt !== "number" ||
    !Number.isFinite(challenge.issuedAt) ||
    typeof challenge.expiresAt !== "number" ||
    !Number.isFinite(challenge.expiresAt) ||
    (challenge.action !== undefined &&
      (typeof challenge.action !== "string" || challenge.action.length > MAX_ACTION_LENGTH)) ||
    (challenge.hostname !== undefined &&
      (typeof challenge.hostname !== "string" || challenge.hostname.length > MAX_HOSTNAME_LENGTH)) ||
    (challenge.ipHash !== undefined &&
      (typeof challenge.ipHash !== "string" ||
        challenge.ipHash.length === 0 ||
        challenge.ipHash.length > MAX_IP_HASH_LENGTH ||
        !BASE64URL_RE.test(challenge.ipHash))) ||
    (submission.hostname !== undefined &&
      (typeof submission.hostname !== "string" ||
        submission.hostname.length > MAX_HOSTNAME_LENGTH)) ||
    (submission.honeypot !== undefined &&
      (typeof submission.honeypot !== "string" ||
        submission.honeypot.length > MAX_HONEYPOT_LENGTH)) ||
    (submission.untrustedEvents !== undefined &&
      (!Number.isInteger(submission.untrustedEvents) || submission.untrustedEvents < 0)) ||
    !Array.isArray(challenge.questionIds) ||
    challenge.questionIds.length === 0 ||
    challenge.questionIds.length > MAX_QUESTION_IDS ||
    submission.answers.length !== challenge.questionIds.length ||
    !challenge.questionIds.every(
      (id) => typeof id === "string" && id.length > 0 && id.length <= MAX_QUESTION_ID_LENGTH,
    )
  ) {
    return rejectChallenge(options, "invalid_payload");
  }

  // 1. Verify HMAC signature over challenge metadata across active/rotated secrets
  const unsignedMeta: Omit<ServerChallengeMetadata, "signature"> = {
    challengeId: challenge.challengeId,
    salt: challenge.salt,
    powDifficulty: challenge.powDifficulty,
    difficulty: challenge.difficulty,
    fairMode: challenge.fairMode,
    ...(challenge.mechanicalCheck !== undefined
      ? { mechanicalCheck: challenge.mechanicalCheck }
      : {}),
    ...(challenge.obfuscateOptionIds !== undefined
      ? { obfuscateOptionIds: challenge.obfuscateOptionIds }
      : {}),
    ...(challenge.action !== undefined ? { action: challenge.action } : {}),
    ...(challenge.hostname !== undefined ? { hostname: challenge.hostname } : {}),
    ...(challenge.ipHash !== undefined ? { ipHash: challenge.ipHash } : {}),
    questionIds: challenge.questionIds,
    issuedAt: challenge.issuedAt,
    expiresAt: challenge.expiresAt,
  };

  const matchedSecret = await findMatchingSecret(
    secrets,
    canonicalChallengeString(unsignedMeta),
    challenge.signature,
  );
  if (!matchedSecret) {
    return rejectChallenge(options, "invalid_signature");
  }

  const now = Date.now();
  if (now > challenge.expiresAt || challenge.issuedAt > now + 5000) {
    return rejectChallenge(options, "challenge_expired");
  }

  if (options.expectedAction && challenge.action !== options.expectedAction) {
    return rejectChallenge(options, "action_mismatch");
  }

  let expectedHost: string | undefined;
  if (options.expectedHostname !== undefined) {
    expectedHost = normalizeHostname(options.expectedHostname);
    if (!expectedHost) {
      return rejectChallenge(options, "hostname_mismatch");
    }
  }
  const challengeHost = normalizeHostname(challenge.hostname);
  const submittedHost =
    submission.hostname !== undefined ? normalizeHostname(submission.hostname) : undefined;
  if (expectedHost !== undefined) {
    if (challengeHost !== expectedHost) {
      return rejectChallenge(options, "hostname_mismatch");
    }
    if (submission.hostname !== undefined && submittedHost !== expectedHost) {
      return rejectChallenge(options, "hostname_mismatch");
    }
  }

  let expectedNormIp: string | undefined;
  if (options.expectedClientIp !== undefined) {
    expectedNormIp = normalizeClientIp(options.expectedClientIp);
    if (!expectedNormIp || !challenge.ipHash) {
      return rejectChallenge(options, "ip_mismatch");
    }
    const expectedIpTag = await deriveIpTag(matchedSecret, expectedNormIp);
    if (!constantTimeEqual(expectedIpTag, challenge.ipHash)) {
      return rejectChallenge(options, "ip_mismatch");
    }
  }

  // 2. Anti-bot checks: honeypot, untrusted events, wall-clock & solve timing, and Proof-of-Work
  if (typeof submission.honeypot === "string" && submission.honeypot.trim().length > 0) {
    return rejectChallenge(options, "honeypot");
  }

  if (options.requireTrustedEvents && (submission.untrustedEvents ?? 0) > 0) {
    return rejectChallenge(options, "untrusted_events");
  }

  const minPerQ = sanitizeInt(options.minQuestionTimeMs, DEFAULT_MIN_QUESTION_TIME_MS, 0);
  const holdFloorMs = challenge.mechanicalCheck && minPerQ > 0 ? MECHANICAL_HOLD_DURATION_MS : 0;
  const minTotalMs = minPerQ * challenge.questionIds.length + holdFloorMs;
  const serverElapsedMs = Math.max(0, now - challenge.issuedAt);
  const reportedDurationMs = Number.isFinite(submission.solveDurationMs)
    ? submission.solveDurationMs
    : 0;

  if (minTotalMs > 0 && (serverElapsedMs < minTotalMs || reportedDurationMs < minTotalMs)) {
    return rejectChallenge(options, "too_fast");
  }

  if (challenge.powDifficulty > 0) {
    const pow = submission.pow;
    if (
      !pow ||
      pow.salt !== challenge.salt ||
      pow.difficulty !== challenge.powDifficulty ||
      !(await verifyProofOfWork(pow))
    ) {
      return rejectChallenge(options, "invalid_pow");
    }
  }

  // 3. Validate answer selection and resolve score inputs (HMAC-obfuscated options by default)
  const questionCatalog = buildQuestionCatalog(options.customQuestions);
  const obfuscated = challenge.obfuscateOptionIds !== false;
  const allowedIds = new Set(challenge.questionIds);
  const seenAnswers = new Set<string>();
  const records: AnswerRecord[] = [];

  for (const item of submission.answers) {
    if (
      !item ||
      typeof item.questionId !== "string" ||
      item.questionId.length > MAX_QUESTION_ID_LENGTH ||
      typeof item.optionId !== "string" ||
      item.optionId.length === 0 ||
      item.optionId.length > MAX_OPTION_ID_LENGTH ||
      !allowedIds.has(item.questionId) ||
      seenAnswers.has(item.questionId)
    ) {
      return rejectChallenge(options, "invalid_answers");
    }
    const question = questionCatalog.get(item.questionId);
    if (!question) {
      return rejectChallenge(options, "invalid_answers");
    }

    let matchedOption = undefined;
    if (obfuscated) {
      for (const opt of question.options) {
        const expectedOptToken = await deriveOptionToken(
          matchedSecret,
          challenge.challengeId,
          question.id,
          opt.id,
        );
        if (constantTimeEqual(expectedOptToken, item.optionId)) {
          matchedOption = opt;
        }
      }
    } else {
      matchedOption = question.options.find((opt) => opt.id === item.optionId);
    }

    if (!matchedOption) {
      return rejectChallenge(options, "invalid_answers");
    }

    seenAnswers.add(item.questionId);
    records.push({
      questionId: question.id,
      optionId: matchedOption.id,
      label: matchedOption.label,
      scoreDelta: matchedOption.scoreDelta,
      ...(matchedOption.trait !== undefined ? { trait: matchedOption.trait } : {}),
      ...(matchedOption.botTrap === true ? { botTrap: true } : {}),
    });
  }

  if (records.length !== challenge.questionIds.length) {
    return rejectChallenge(options, "invalid_answers");
  }

  // 4. Re-check freshness and reserve the single graded attempt before evaluating any answers.
  if (Date.now() > challenge.expiresAt) {
    return rejectChallenge(options, "challenge_expired");
  }
  const challengeStore = options.challengeStore ?? defaultChallengeStore;
  const claimed = await challengeStore.consume(`chal:${challenge.challengeId}`, challenge.expiresAt);
  if (!claimed) {
    return rejectChallenge(options, "challenge_replayed");
  }

  // 5. Re-check the deadline after the store claim, then grade and sign only on a pass.
  const issueNow = Date.now();
  if (issueNow > challenge.expiresAt) {
    return rejectChallenge(options, "challenge_expired");
  }
  const evaluated = evaluateHumanity(records, challenge.difficulty, 1, Math.random, {
    fairMode: challenge.fairMode,
  });
  if (!evaluated.verified) {
    return rejectChallenge(options, "low_score");
  }

  const tokenTtlMs = sanitizeInt(options.tokenTtlMs, DEFAULT_TOKEN_TTL_MS, 5_000);
  const tokenExp = issueNow + tokenTtlMs;
  const trustedHost = challengeHost;

  let tokenIpHash: string | undefined;
  if (expectedNormIp !== undefined) {
    tokenIpHash =
      matchedSecret === primarySecret && challenge.ipHash
        ? challenge.ipHash
        : await deriveIpTag(primarySecret, expectedNormIp);
  } else if (challenge.ipHash && matchedSecret === primarySecret) {
    tokenIpHash = challenge.ipHash;
  }

  const claims: SignedTokenClaims = {
    v: 1,
    jti: randomBase64Url(16),
    iat: issueNow,
    exp: tokenExp,
    diff: challenge.difficulty,
    ...(trustedHost ? { host: trustedHost } : {}),
    ...(challenge.action ? { act: challenge.action } : {}),
    ...(tokenIpHash ? { iph: tokenIpHash } : {}),
  };

  const payloadB64 = encodeJsonBase64Url(claims);
  const tokenSig = await signHmac(primarySecret, `${TOKEN_PREFIX}.${payloadB64}`);
  const token = `${TOKEN_PREFIX}.${payloadB64}.${tokenSig}`;

  return {
    verified: true,
    token,
    expiresAt: new Date(tokenExp).toISOString(),
    humanityScore: evaluated.humanityScore,
    classification: evaluated.classification,
    traits: evaluated.traits,
  };
}

/**
 * Verifies a server-issued `hc_s1.*` token in your backend route handler.
 * Pass `store` (e.g. `new MemoryTokenStore()` or an atomic Redis / D1 / Durable Object store) to enforce single-use replay protection.
 */
export async function verifyToken(
  token: string,
  options: VerifyTokenOptions,
): Promise<VerifiedTokenPayload> {
  const secrets = resolveSecrets(options.secret);

  if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
    return { valid: false, reason: "invalid_format" };
  }

  const trimmed = token.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) {
    return { valid: false, reason: "invalid_format" };
  }

  const [, payloadB64, sig] = parts;
  if (
    !payloadB64 ||
    !sig ||
    payloadB64.length > MAX_TOKEN_PAYLOAD_LENGTH ||
    sig.length > MAX_SIGNATURE_LENGTH ||
    !BASE64URL_RE.test(payloadB64) ||
    !BASE64URL_RE.test(sig)
  ) {
    return { valid: false, reason: "invalid_format" };
  }

  const matchedSecret = await findMatchingSecret(
    secrets,
    `${TOKEN_PREFIX}.${payloadB64}`,
    sig,
  );
  if (!matchedSecret) {
    return { valid: false, reason: "invalid_signature" };
  }

  const claims = decodeJsonBase64Url<SignedTokenClaims>(payloadB64);
  if (
    !claims ||
    claims.v !== 1 ||
    typeof claims.jti !== "string" ||
    claims.jti.length === 0 ||
    claims.jti.length > MAX_CHALLENGE_ID_LENGTH ||
    typeof claims.iat !== "number" ||
    !Number.isFinite(claims.iat) ||
    typeof claims.exp !== "number" ||
    !Number.isFinite(claims.exp)
  ) {
    return { valid: false, reason: "invalid_format" };
  }

  if (Date.now() > claims.exp) {
    return { valid: false, reason: "expired" };
  }

  const claimHost = normalizeHostname(claims.host);
  if (options.expectedHostname !== undefined) {
    const expectedHost = normalizeHostname(options.expectedHostname);
    if (!expectedHost || claimHost !== expectedHost) {
      return { valid: false, reason: "hostname_mismatch" };
    }
  }

  if (options.expectedAction && claims.act !== options.expectedAction) {
    return { valid: false, reason: "action_mismatch" };
  }

  if (options.expectedClientIp !== undefined) {
    const expectedNormIp = normalizeClientIp(options.expectedClientIp);
    if (!expectedNormIp || typeof claims.iph !== "string" || !claims.iph) {
      return { valid: false, reason: "ip_mismatch" };
    }
    const expectedIpTag = await deriveIpTag(matchedSecret, expectedNormIp);
    if (!constantTimeEqual(expectedIpTag, claims.iph)) {
      return { valid: false, reason: "ip_mismatch" };
    }
  }

  if (options.store) {
    const claimed = await options.store.consume(`tok:${claims.jti}`, claims.exp);
    if (!claimed) {
      return { valid: false, reason: "replayed" };
    }
  }

  if (Date.now() > claims.exp) {
    return { valid: false, reason: "expired" };
  }

  return {
    valid: true,
    jti: claims.jti,
    issuedAt: claims.iat,
    expiresAt: claims.exp,
    difficulty: claims.diff,
    ...(claimHost !== undefined ? { hostname: claimHost } : {}),
    ...(claims.act !== undefined ? { action: claims.act } : {}),
  };
}

/**
 * Convenience factory that pre-binds a shared replay-protection store (`MemoryTokenStore` by default),
 * HMAC secret(s), and optional relying-party `hostname` / `action` / `customQuestions` so challenge and
 * token replay protection cannot be accidentally omitted.
 */
export function createCaptchaVerifier(config: CreateCaptchaVerifierOptions): CaptchaVerifier {
  resolveSecrets(config.secret);
  if (config.hostname !== undefined && !normalizeHostname(config.hostname)) {
    throw new Error("HumanCAPTCHA server hostname must be a valid non-empty hostname.");
  }
  const store = config.store ?? new MemoryTokenStore();

  return {
    store,
    createChallenge(overrides) {
      const resolvedHostname = overrides?.hostname ?? config.hostname;
      const resolvedAction = overrides?.action ?? config.action;
      const resolvedCustomQuestions = overrides?.customQuestions ?? config.customQuestions;
      return createChallenge({
        ...overrides,
        secret: overrides?.secret ?? config.secret,
        ...(resolvedHostname !== undefined ? { hostname: resolvedHostname } : {}),
        ...(resolvedAction !== undefined ? { action: resolvedAction } : {}),
        ...(resolvedCustomQuestions !== undefined
          ? { customQuestions: resolvedCustomQuestions }
          : {}),
      });
    },
    verifyChallenge(submission, overrides) {
      const resolvedHostname = overrides?.expectedHostname ?? config.hostname;
      const resolvedAction = overrides?.expectedAction ?? config.action;
      const resolvedCustomQuestions = overrides?.customQuestions ?? config.customQuestions;
      return verifyChallenge(submission, {
        ...overrides,
        secret: overrides?.secret ?? config.secret,
        challengeStore: overrides?.challengeStore ?? store,
        ...(resolvedHostname !== undefined ? { expectedHostname: resolvedHostname } : {}),
        ...(resolvedAction !== undefined ? { expectedAction: resolvedAction } : {}),
        ...(resolvedCustomQuestions !== undefined
          ? { customQuestions: resolvedCustomQuestions }
          : {}),
      });
    },
    verifyToken(token, overrides) {
      const resolvedHostname = overrides?.expectedHostname ?? config.hostname;
      const resolvedAction = overrides?.expectedAction ?? config.action;
      return verifyToken(token, {
        ...overrides,
        secret: overrides?.secret ?? config.secret,
        store: overrides?.store ?? store,
        ...(resolvedHostname !== undefined ? { expectedHostname: resolvedHostname } : {}),
        ...(resolvedAction !== undefined ? { expectedAction: resolvedAction } : {}),
      });
    },
  };
}

export type {
  CaptchaSecret,
  Difficulty,
  PublicQuestion,
  Question,
  ServerChallenge,
  ServerChallengeMetadata,
  ServerVerifyResponse,
  ServerVerifySubmission,
  TokenStore,
  VerifiedTokenPayload,
  VerifyChallengeRejectReason,
};
