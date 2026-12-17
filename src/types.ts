export type QuestionDifficulty = "easy" | "medium" | "hard" | "impossible";

export type Difficulty = QuestionDifficulty | "random";

export type ResolvedTheme = "light" | "dark";

export type Theme = ResolvedTheme | "auto";

export type AccentColor = "blue" | "black" | "red" | "green" | "pink" | "cyan" | "orange";

export type DisplayMode = "modal" | "inline";

export type WidgetSize = "normal" | "compact";

export type ButtonStyle = "checkbox" | "button" | "invisible";

export type WidgetRadius = "sharp" | "rounded" | "pill";

export type VerificationMethod = "questionnaire";

export type WidgetPhase =
  | "idle"
  | "question"
  | "hold"
  | "impossible-finale"
  | "analyzing"
  | "result";

export type ImpossibleFinaleKind =
  | "gaslight-box"
  | "do-not-click"
  | "stopwatch"
  | "perfect-circle"
  | "credit-card-text"
  | "infinite-terms"
  | "audio-captcha"
  | "precision-slider"
  | "rigged-hold"
  | "impossible-grid";

export type LegalDocument = "privacy" | "terms";

/** Single HMAC secret string or ordered list `[primarySecret, ...previousSecrets]` for key rotation. */
export type CaptchaSecret = string | readonly string[];

export interface HumanCaptchaError {
  stage: "challenge" | "verify";
  message: string;
  status?: number;
}

export type VerifyChallengeRejectReason =
  | "invalid_payload"
  | "invalid_signature"
  | "challenge_expired"
  | "action_mismatch"
  | "hostname_mismatch"
  | "ip_mismatch"
  | "honeypot"
  | "untrusted_events"
  | "too_fast"
  | "invalid_pow"
  | "invalid_answers"
  | "low_score"
  | "challenge_replayed";

export interface ProofOfWorkResult {
  salt: string;
  nonce: number;
  hash: string;
  difficulty: number;
  durationMs: number;
}

export interface VerificationSignals {
  solveDurationMs: number;
  honeypotTriggered: boolean;
  untrustedEvents: number;
  tooFast: boolean;
  powVerified: boolean;
}

export interface AntiBotOptions {
  /** Mounts an invisible honeypot field that rejects automated form fillers. Defaults to true. */
  honeypot?: boolean;
  /** Minimum average time (ms) per question before flagging inhuman solve speed. Defaults to 280. */
  minQuestionTimeMs?: number;
  /** Rejects synthetic script-dispatched clicks/keys (event.isTrusted === false). Defaults to false. */
  requireTrustedEvents?: boolean;
  /** Leading hex zeros for silent SHA-256 Proof-of-Work during diagnostics (0 disables). Defaults to 3 in browsers. */
  powDifficulty?: number;
  /** Consecutive failures before enforcing a retry cooldown (0 disables). Defaults to 3. */
  maxFailuresBeforeCooldown?: number;
  /** Base cooldown duration in ms after hitting maxFailuresBeforeCooldown. Defaults to 5000. */
  cooldownMs?: number;
}

export interface PublicQuestionOption {
  id: string;
  label: string;
}

export interface QuestionOption extends PublicQuestionOption {
  scoreDelta: number;
  trait?: string;
  reaction?: string;
  /** Immediate fail flag for explicit self-incriminating bot/LLM confession answers. */
  botTrap?: boolean;
}

export interface PublicQuestion {
  id: string;
  category: string;
  difficulty: QuestionDifficulty;
  prompt: string;
  image?: string;
  imageAlt?: string;
  options: PublicQuestionOption[];
}

export interface Question extends PublicQuestion {
  options: QuestionOption[];
}

export interface ServerChallenge {
  challengeId: string;
  salt: string;
  powDifficulty: number;
  difficulty: Difficulty;
  fairMode: boolean;
  mechanicalCheck?: boolean;
  obfuscateOptionIds?: boolean;
  action?: string;
  hostname?: string;
  ipHash?: string;
  questions: PublicQuestion[];
  issuedAt: number;
  expiresAt: number;
  signature: string;
}

export interface ServerChallengeMetadata {
  challengeId: string;
  salt: string;
  powDifficulty: number;
  difficulty: Difficulty;
  fairMode: boolean;
  mechanicalCheck?: boolean;
  obfuscateOptionIds?: boolean;
  action?: string;
  hostname?: string;
  ipHash?: string;
  questionIds: string[];
  issuedAt: number;
  expiresAt: number;
  signature: string;
}

export interface ServerVerifySubmission {
  challenge: ServerChallengeMetadata;
  answers: Array<{ questionId: string; optionId: string }>;
  pow?: ProofOfWorkResult;
  solveDurationMs: number;
  honeypot?: string;
  untrustedEvents?: number;
  hostname?: string;
}

export interface ServerVerifyResponse {
  verified: boolean;
  token?: string;
  expiresAt?: string;
  humanityScore: number;
  classification: string;
  traits: string[];
  failureReason?: string;
}

export interface TokenStore {
  /**
   * Atomically claims an unused ID until `expiresAtMs`.
   * Returns `true` if newly consumed, or `false` if already used (or if the store cannot safely record it).
   */
  consume(id: string, expiresAtMs: number): boolean | Promise<boolean>;
}

export interface VerifiedTokenPayload {
  valid: boolean;
  reason?:
    | "invalid_format"
    | "invalid_signature"
    | "expired"
    | "replayed"
    | "hostname_mismatch"
    | "action_mismatch"
    | "ip_mismatch";
  jti?: string;
  issuedAt?: number;
  expiresAt?: number;
  difficulty?: Difficulty;
  hostname?: string;
  action?: string;
}

export interface AnswerRecord {
  questionId: string;
  optionId: string;
  label: string;
  scoreDelta: number;
  trait?: string;
  botTrap?: boolean;
}

export interface HumanCaptchaResult {
  verified: boolean;
  humanityScore: number;
  classification: string;
  difficulty: Difficulty;
  verificationMethod: VerificationMethod;
  attempts: number;
  traits: string[];
  verdict: string;
  failureReason?: string;
  /** Client-side verification token issued when verified is true. */
  token?: string;
  /** ISO-8601 timestamp when verification finished. */
  verifiedAt?: string;
  /** ISO-8601 deadline for a server-issued token or a local token with a positive TTL. */
  expiresAt?: string;
  /** Proof-of-Work solution produced during diagnostics when enabled. */
  pow?: ProofOfWorkResult;
  /** Privacy-safe behavioral & anti-bot telemetry summary for this attempt. */
  signals?: VerificationSignals;
  disclaimer: string;
}

export interface HumanCaptchaOptions {
  container: string | HTMLElement;
  /** Selected difficulty level. Defaults to "random" (all difficulties). */
  difficulty?: Difficulty;
  /** Number of questions presented per verification attempt. Defaults to 4. */
  questionCount?: number;
  /** Optional allowlist of specific built-in (or custom) question IDs to pick from (in random order). */
  questionIds?: string[];
  /** Optional custom question bank supplied by the host site (replaces default pool unless combined with ALL_QUESTIONS). */
  customQuestions?: readonly Question[];
  /** Widget color theme ("light", "dark", or "auto" to follow OS preference). Defaults to "light". */
  theme?: Theme;
  /** Built-in accent gradient color preset. Defaults to "blue". */
  accentColor?: AccentColor;
  /** Display mode ("modal" overlay or "inline" card). Defaults to "modal". */
  mode?: DisplayMode;
  /** Trigger widget size ("normal" or "compact"). Defaults to "normal". */
  size?: WidgetSize;
  /** Trigger appearance ("checkbox" classic box, standalone CTA "button", or "invisible" modal-only trigger). Defaults to "checkbox". */
  buttonStyle?: ButtonStyle;
  /** Custom trigger label text. Defaults to "I am human". */
  label?: string;
  /** Corner radius preset for the trigger, modal, and buttons ("sharp", "rounded", or "pill"). Defaults to "rounded". */
  radius?: WidgetRadius;
  /** Applies a subtle backdrop blur behind the modal overlay. Defaults to true. */
  backdropBlur?: boolean;
  /** Whether to show the result summary screen after verification. Set false to grant access immediately on pass. Defaults to true. */
  showResultScreen?: boolean;
  /** Whether to show the brief diagnostics loading screen before revealing the result. Set false to jump straight to the result (or passed/failed in Direct Access Mode) while keeping anti-bot checks active. Defaults to true. */
  showLoadingScreen?: boolean;
  /** Displays observed "Detected characteristics" traits on the result card (always included in the downloaded SVG certificate). Defaults to false. */
  showTraits?: boolean;
  /** Disables random comedic failure chance so real humans answering well always pass. Defaults to false. */
  fairMode?: boolean;
  /** Appends an interactive 1.5s press-and-hold human patience check before diagnostics. Defaults to false. */
  mechanicalCheck?: boolean;
  /** Displays the "AI agent? Click here" trap button in the modal footer. Defaults to true. */
  aiAgentBait?: boolean;
  /** Verification token lifetime in ms (0 disables expiration). Defaults to 120000 (2 minutes). */
  tokenTtlMs?: number;
  /** Optional hidden <input> name synced with the verification token (or "" when unverified/expired). */
  inputName?: string;
  /** Automatically prevents parent <form> submission until verification passes. Defaults to false. */
  blockFormSubmit?: boolean;
  /** Client-side anti-bot checks (honeypot, timing, silent PoW, retry cooldown). Defaults to true. */
  antiBot?: boolean | AntiBotOptions;
  /** Optional server endpoint returning a signed ServerChallenge JSON (enables Server-Verified Mode). */
  challengeUrl?: string;
  /** Optional server endpoint accepting POST ServerVerifySubmission and returning ServerVerifyResponse. */
  verifyUrl?: string;
  /** Optional extra HTTP headers sent with challengeUrl / verifyUrl requests (e.g., CSRF tokens). */
  fetchHeaders?: Record<string, string>;
  /** Optional action identifier (e.g., "signup", "login") bound into server-verified tokens. */
  action?: string;
  /** Network timeout in ms for challengeUrl / verifyUrl requests (0 disables). Defaults to 15000. */
  networkTimeoutMs?: number;
  /** Optional tabindex applied to the trigger button. */
  tabIndex?: number;
  /** Optional CSP nonce applied when falling back to an inline Shadow DOM <style> tag. */
  cspNonce?: string;
  analysisDurationMs?: number;
  onComplete?: (result: HumanCaptchaResult) => void;
  onFailure?: (result: HumanCaptchaResult) => void;
  onExpire?: () => void;
  /** Fires when Server-Verified Mode encounters a network, timeout, or HTTP transport error. */
  onError?: (error: HumanCaptchaError) => void;
}
