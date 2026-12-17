import { describe, expect, it, vi } from "vitest";
import { solveProofOfWork } from "../src/core/pow";
import {
  createCaptchaVerifier,
  createChallenge,
  MemoryTokenStore,
  normalizeHostname,
  verifyChallenge,
  verifyToken,
} from "../src/server/index";
import type {
  Question,
  ServerChallenge,
  ServerVerifySubmission,
  VerifyChallengeRejectReason,
} from "../src/types";

const TEST_SECRET = "super-secret-human-captcha-key-2026";
const ROTATED_NEW_SECRET = "rotated-primary-human-captcha-secret-2027";

function pickOptionId(challenge: ServerChallenge, questionId: string, labelMatch: string): string {
  const q = challenge.questions.find((item) => item.id === questionId);
  const opt = q?.options.find((o) => o.label.includes(labelMatch));
  if (!opt) {
    throw new Error(`Test option matching "${labelMatch}" not found in question "${questionId}"`);
  }
  return opt.id;
}

function buildMeta(challenge: ServerChallenge) {
  return {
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
    questionIds: challenge.questions.map((q) => q.id),
    issuedAt: challenge.issuedAt,
    expiresAt: challenge.expiresAt,
    signature: challenge.signature,
  };
}

describe("human-captcha/server", () => {
  it("strips scoreDelta and trait from createChallenge() public questions", async () => {
    const challenge = await createChallenge({
      secret: TEST_SECRET,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      powDifficulty: 2,
      action: "signup",
    });

    expect(challenge.questions).toHaveLength(1);
    expect(challenge.signature).toBeTruthy();
    expect(challenge.action).toBe("signup");

    const opt = challenge.questions[0]!.options[0] as unknown as Record<string, unknown>;
    expect(opt["id"]).toMatch(/^op_/);
    expect(opt["label"]).toBeTruthy();
    expect("scoreDelta" in opt).toBe(false);
    expect("trait" in opt).toBe(false);
    expect("botTrap" in opt).toBe(false);
  });

  it("verifies valid challenge + PoW, issues signed hc_s1 token, and blocks replay", async () => {
    const challengeStore = new MemoryTokenStore();
    const tokenStore = new MemoryTokenStore();

    const challenge = await createChallenge({
      secret: TEST_SECRET,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      powDifficulty: 2,
      fairMode: true,
      action: "signup",
      hostname: "example.com",
    });

    const pow = await solveProofOfWork(challenge.salt, challenge.powDifficulty);
    const reenterId = pickOptionId(challenge, "easy-room-forget", "Leave and re-enter");
    const submission: ServerVerifySubmission = {
      challenge: buildMeta(challenge),
      answers: [{ questionId: "easy-room-forget", optionId: reenterId }],
      pow,
      solveDurationMs: 1200,
      honeypot: "",
      hostname: "example.com",
    };

    const verified = await verifyChallenge(submission, {
      secret: TEST_SECRET,
      minQuestionTimeMs: 0,
      challengeStore,
      expectedAction: "signup",
      expectedHostname: "example.com",
    });

    expect(verified.verified).toBe(true);
    expect(verified.token).toMatch(/^hc_s1\./);
    expect(verified.expiresAt).toBeTruthy();

    // Replaying the same challengeId fails
    const replayChallenge = await verifyChallenge(submission, {
      secret: TEST_SECRET,
      minQuestionTimeMs: 0,
      challengeStore,
    });
    expect(replayChallenge.verified).toBe(false);

    // First verifyToken succeeds
    const check1 = await verifyToken(verified.token!, {
      secret: TEST_SECRET,
      store: tokenStore,
      expectedAction: "signup",
      expectedHostname: "example.com",
    });
    expect(check1.valid).toBe(true);
    expect(check1.action).toBe("signup");
    expect(check1.hostname).toBe("example.com");

    // Second verifyToken with same token is rejected as replayed
    const check2 = await verifyToken(verified.token!, {
      secret: TEST_SECRET,
      store: tokenStore,
      expectedAction: "signup",
      expectedHostname: "example.com",
    });
    expect(check2.valid).toBe(false);
    expect(check2.reason).toBe("replayed");
  });

  it("rejects tampered challenge signatures, bad PoW, honeypot, and tampered/wrong-action tokens", async () => {
    const challenge = await createChallenge({
      secret: TEST_SECRET,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      powDifficulty: 2,
      action: "login",
    });

    const pow = await solveProofOfWork(challenge.salt, challenge.powDifficulty);
    const reenterId = pickOptionId(challenge, "easy-room-forget", "Leave and re-enter");
    const meta = buildMeta(challenge);

    // Tampered powDifficulty breaks HMAC signature
    const tampered = await verifyChallenge(
      {
        challenge: { ...meta, powDifficulty: 0 },
        answers: [{ questionId: "easy-room-forget", optionId: reenterId }],
        solveDurationMs: 1000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0 },
    );
    expect(tampered.verified).toBe(false);

    // Hardcoded raw static optionId ("reenter") is rejected when obfuscateOptionIds is enabled (default)
    const rawIdAttempt = await verifyChallenge(
      {
        challenge: meta,
        answers: [{ questionId: "easy-room-forget", optionId: "reenter" }],
        pow,
        solveDurationMs: 1000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0 },
    );
    expect(rawIdAttempt.verified).toBe(false);

    // Wrong PoW nonce rejected
    const badPow = await verifyChallenge(
      {
        challenge: meta,
        answers: [{ questionId: "easy-room-forget", optionId: reenterId }],
        pow: { ...pow, nonce: pow.nonce + 1 },
        solveDurationMs: 1000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0 },
    );
    expect(badPow.verified).toBe(false);

    // Filled honeypot rejected
    const honeypotHit = await verifyChallenge(
      {
        challenge: meta,
        answers: [{ questionId: "easy-room-forget", optionId: reenterId }],
        pow,
        solveDurationMs: 1000,
        honeypot: "https://bot.invalid",
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0 },
    );
    expect(honeypotHit.verified).toBe(false);

    // Legitimate token check with mismatched action & tampered signature
    const ok = await verifyChallenge(
      {
        challenge: meta,
        answers: [{ questionId: "easy-room-forget", optionId: reenterId }],
        pow,
        solveDurationMs: 1000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0 },
    );
    expect(ok.verified).toBe(true);

    const wrongAction = await verifyToken(ok.token!, {
      secret: TEST_SECRET,
      expectedAction: "signup",
    });
    expect(wrongAction.valid).toBe(false);
    expect(wrongAction.reason).toBe("action_mismatch");

    const wrongSecret = await verifyToken(ok.token!, {
      secret: "different-server-secret-9999",
    });
    expect(wrongSecret.valid).toBe(false);
    expect(wrongSecret.reason).toBe("invalid_signature");
  });

  it("sanitizes untrusted createChallenge options, blocks PoW difficulty DoS, and caps MemoryTokenStore", async () => {
    // Non-finite numbers and invalid/prototype difficulty names fall back safely
    const challenge = await createChallenge({
      secret: TEST_SECRET,
      difficulty: "constructor" as unknown as ServerChallenge["difficulty"],
      questionCount: Number.NaN,
      powDifficulty: Number.NaN,
      challengeTtlMs: Number.POSITIVE_INFINITY,
    });
    expect(challenge.difficulty).toBe("random");
    expect(challenge.questions.length).toBe(4);
    expect(challenge.powDifficulty).toBe(3);

    // Crafted huge pow.difficulty and extra garbage answers fail cleanly without throwing
    const meta = buildMeta(challenge);
    const dosPow = await verifyChallenge(
      {
        challenge: meta,
        answers: challenge.questions.map((q) => ({
          questionId: q.id,
          optionId: q.options[0]!.id,
        })),
        pow: {
          salt: challenge.salt,
          nonce: 0,
          difficulty: 999_999_999,
          hash: "0".repeat(64),
          durationMs: 0,
        },
        solveDurationMs: 5000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0 },
    );
    expect(dosPow.verified).toBe(false);

    const extraAnswers = await verifyChallenge(
      {
        challenge: meta,
        answers: [
          ...challenge.questions.map((q) => ({
            questionId: q.id,
            optionId: q.options[0]!.id,
          })),
          { questionId: "extra", optionId: "extra" },
        ],
        solveDurationMs: 5000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0 },
    );
    expect(extraAnswers.verified).toBe(false);

    // MemoryTokenStore fails closed at maxEntries instead of evicting unexpired records
    const store = new MemoryTokenStore({ maxEntries: 2, pruneIntervalMs: 60_000 });
    const future = Date.now() + 60_000;
    expect(store.consume("id-1", future)).toBe(true);
    expect(store.consume("id-2", future)).toBe(true);
    expect(store.consume("id-3", future)).toBe(false);
    expect(store.size).toBe(2);
    expect(store.has("id-1")).toBe(true);
    expect(store.has("id-2")).toBe(true);
    expect(store.consume("id-1", future)).toBe(false);

    // MemoryTokenStore declines already-expired deadlines and reclaims once-live expired records
    const expiryStore = new MemoryTokenStore({ maxEntries: 1, pruneIntervalMs: 60_000 });
    expect(expiryStore.consume("already-expired", Date.now() - 1000)).toBe(false);
    expect(expiryStore.size).toBe(0);

    vi.useFakeTimers();
    try {
      const now = Date.now();
      expect(expiryStore.consume("short-lived", now + 500)).toBe(true);
      expect(expiryStore.consume("blocked-while-live", now + 10_000)).toBe(false);
      vi.advanceTimersByTime(600);
      expect(expiryStore.consume("reclaimed-slot", Date.now() + 10_000)).toBe(true);
      expect(expiryStore.has("reclaimed-slot")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("bounds expiration sweeps at capacity even with unthrottled routine pruning", () => {
    vi.useFakeTimers();
    try {
      const store = new MemoryTokenStore({ maxEntries: 1, pruneIntervalMs: 0 });
      const now = Date.now();
      expect(store.consume("first", now + 5)).toBe(true);
      expect(store.consume("while-full", now + 5000)).toBe(false);

      vi.advanceTimersByTime(10);
      expect(store.consume("too-soon-to-sweep", now + 5000)).toBe(false);
      expect(store.size).toBe(1);

      vi.advanceTimersByTime(1000);
      expect(store.consume("reclaimed-slot", now + 5000)).toBe(true);
      expect(store.has("reclaimed-slot")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("never signs untrusted submission.hostname into tokens and binds server-configured challenge hostname", async () => {
    // 1. No hostname configured on server -> attacker body hostname MUST NOT become token host claim
    const unbound = await createChallenge({
      secret: TEST_SECRET,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      powDifficulty: 0,
      fairMode: true,
    });

    const verifiedUnbound = await verifyChallenge(
      {
        challenge: buildMeta(unbound),
        answers: [
          {
            questionId: "easy-room-forget",
            optionId: pickOptionId(unbound, "easy-room-forget", "Leave and re-enter"),
          },
        ],
        solveDurationMs: 1000,
        hostname: "victim-site.com",
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0 },
    );
    expect(verifiedUnbound.verified).toBe(true);

    const forgedHostCheck = await verifyToken(verifiedUnbound.token!, {
      secret: TEST_SECRET,
      expectedHostname: "victim-site.com",
    });
    expect(forgedHostCheck.valid).toBe(false);
    expect(forgedHostCheck.reason).toBe("hostname_mismatch");

    const plainCheck = await verifyToken(verifiedUnbound.token!, { secret: TEST_SECRET });
    expect(plainCheck.valid).toBe(true);
    expect(plainCheck.hostname).toBeUndefined();

    // 2. Hostname bound at createChallenge() -> signed into challenge and carried into token
    const bound = await createChallenge({
      secret: TEST_SECRET,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      powDifficulty: 0,
      fairMode: true,
      hostname: "Trusted.Example.COM",
    });
    expect(bound.hostname).toBe("trusted.example.com");

    // Tampering bound challenge hostname breaks HMAC
    const boundOptId = pickOptionId(bound, "easy-room-forget", "Leave and re-enter");
    const tamperedHost = await verifyChallenge(
      {
        challenge: { ...buildMeta(bound), hostname: "evil.example.com" },
        answers: [{ questionId: "easy-room-forget", optionId: boundOptId }],
        solveDurationMs: 1000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0 },
    );
    expect(tamperedHost.verified).toBe(false);

    // Valid submission carries server-bound hostname even if client omits submission.hostname
    const verifiedBound = await verifyChallenge(
      {
        challenge: buildMeta(bound),
        answers: [{ questionId: "easy-room-forget", optionId: boundOptId }],
        solveDurationMs: 1000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0, expectedHostname: "trusted.example.com" },
    );
    expect(verifiedBound.verified).toBe(true);

    const tokenCheck = await verifyToken(verifiedBound.token!, {
      secret: TEST_SECRET,
      expectedHostname: "trusted.example.com",
    });
    expect(tokenCheck.valid).toBe(true);
    expect(tokenCheck.hostname).toBe("trusted.example.com");

    // 3. Unbound challenge MUST be rejected when verifyChallenge enforces expectedHostname
    const unboundRejected = await verifyChallenge(
      {
        challenge: buildMeta(unbound),
        answers: [
          {
            questionId: "easy-room-forget",
            optionId: pickOptionId(unbound, "easy-room-forget", "Leave and re-enter"),
          },
        ],
        solveDurationMs: 1000,
        hostname: "trusted.example.com",
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0, expectedHostname: "trusted.example.com" },
    );
    expect(unboundRejected.verified).toBe(false);

    // 4. Blank/invalid configured hostnames fail closed
    await expect(
      createChallenge({ secret: TEST_SECRET, hostname: "   " }),
    ).rejects.toThrow(/hostname/i);

    const badExpectedVerify = await verifyChallenge(
      {
        challenge: buildMeta(bound),
        answers: [{ questionId: "easy-room-forget", optionId: boundOptId }],
        solveDurationMs: 1000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0, expectedHostname: "   " },
    );
    expect(badExpectedVerify.verified).toBe(false);

    const badExpectedToken = await verifyToken(verifiedBound.token!, {
      secret: TEST_SECRET,
      expectedHostname: "   ",
    });
    expect(badExpectedToken.valid).toBe(false);
    expect(badExpectedToken.reason).toBe("hostname_mismatch");
  });

  it("rejects in-flight challenges that expire while async verification is running", async () => {
    vi.useFakeTimers();
    try {
      const challenge = await createChallenge({
        secret: TEST_SECRET,
        difficulty: "easy",
        questionIds: ["easy-room-forget"],
        questionCount: 1,
        powDifficulty: 0,
        challengeTtlMs: 10_000,
        fairMode: true,
      });

      const slowStore = {
        async consume() {
          // Simulate clock crossing challenge expiry while awaiting store claim
          vi.advanceTimersByTime(15_000);
          return true;
        },
      };

      const lateRes = await verifyChallenge(
        {
          challenge: buildMeta(challenge),
          answers: [
            {
              questionId: "easy-room-forget",
              optionId: pickOptionId(challenge, "easy-room-forget", "Leave and re-enter"),
            },
          ],
          solveDurationMs: 1000,
        },
        { secret: TEST_SECRET, minQuestionTimeMs: 0, challengeStore: slowStore },
      );

      expect(lateRes.verified).toBe(false);
      expect(lateRes.token).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects oversized challenge and token inputs before invoking HMAC signing", async () => {
    const signSpy = vi.spyOn(globalThis.crypto.subtle, "sign");
    try {
      const oversizedChallenge = await verifyChallenge(
        {
          challenge: {
            challengeId: "a".repeat(200),
            salt: "salt",
            powDifficulty: 3,
            difficulty: "easy",
            fairMode: true,
            questionIds: Array.from({ length: 100 }, (_, i) => `q-${i}`),
            issuedAt: Date.now(),
            expiresAt: Date.now() + 60_000,
            signature: "abc123",
          },
          answers: Array.from({ length: 100 }, (_, i) => ({
            questionId: `q-${i}`,
            optionId: "a",
          })),
          solveDurationMs: 5000,
        },
        { secret: TEST_SECRET, minQuestionTimeMs: 0 },
      );
      expect(oversizedChallenge.verified).toBe(false);

      const oversizedToken = await verifyToken(`hc_s1.${"a".repeat(3000)}.sig`, {
        secret: TEST_SECRET,
      });
      expect(oversizedToken.valid).toBe(false);
      expect(oversizedToken.reason).toBe("invalid_format");

      expect(signSpy).not.toHaveBeenCalled();
    } finally {
      signSpy.mockRestore();
    }
  });

  it("enforces atomic single-use under concurrent replays and does not consume challengeStore on invalid attempts", async () => {
    const challengeStore = new MemoryTokenStore();
    const tokenStore = new MemoryTokenStore();

    const challenge = await createChallenge({
      secret: TEST_SECRET,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      powDifficulty: 2,
      fairMode: true,
      action: "signup",
      hostname: "example.com",
    });
    const pow = await solveProofOfWork(challenge.salt, challenge.powDifficulty);
    const reenterId = pickOptionId(challenge, "easy-room-forget", "Leave and re-enter");
    const meta = buildMeta(challenge);

    // Failed attempt (bad PoW) MUST NOT consume a slot in challengeStore
    const failed = await verifyChallenge(
      {
        challenge: meta,
        answers: [{ questionId: "easy-room-forget", optionId: reenterId }],
        pow: { ...pow, nonce: pow.nonce + 1 },
        solveDurationMs: 1000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0, challengeStore },
    );
    expect(failed.verified).toBe(false);
    expect(challengeStore.size).toBe(0);

    // Concurrent valid submissions of the same challenge -> strictly ONE succeeds
    const validSubmission: ServerVerifySubmission = {
      challenge: meta,
      answers: [{ questionId: "easy-room-forget", optionId: reenterId }],
      pow,
      solveDurationMs: 1000,
      hostname: "example.com",
    };

    const challengeAttempts = await Promise.all([
      verifyChallenge(validSubmission, {
        secret: TEST_SECRET,
        minQuestionTimeMs: 0,
        challengeStore,
        expectedAction: "signup",
        expectedHostname: "example.com",
      }),
      verifyChallenge(validSubmission, {
        secret: TEST_SECRET,
        minQuestionTimeMs: 0,
        challengeStore,
        expectedAction: "signup",
        expectedHostname: "example.com",
      }),
      verifyChallenge(validSubmission, {
        secret: TEST_SECRET,
        minQuestionTimeMs: 0,
        challengeStore,
        expectedAction: "signup",
        expectedHostname: "example.com",
      }),
    ]);

    const passedChallenges = challengeAttempts.filter((r) => r.verified);
    expect(passedChallenges).toHaveLength(1);
    const issuedToken = passedChallenges[0]!.token!;

    // Concurrent redemptions of the same token -> strictly ONE succeeds
    const tokenAttempts = await Promise.all([
      verifyToken(issuedToken, {
        secret: TEST_SECRET,
        store: tokenStore,
        expectedAction: "signup",
        expectedHostname: "example.com",
      }),
      verifyToken(issuedToken, {
        secret: TEST_SECRET,
        store: tokenStore,
        expectedAction: "signup",
        expectedHostname: "example.com",
      }),
      verifyToken(issuedToken, {
        secret: TEST_SECRET,
        store: tokenStore,
        expectedAction: "signup",
        expectedHostname: "example.com",
      }),
    ]);

    expect(tokenAttempts.filter((r) => r.valid)).toHaveLength(1);
    expect(tokenAttempts.filter((r) => !r.valid && r.reason === "replayed")).toHaveLength(2);
  });

  it("never issues a token for difficulty: 'impossible' even with valid PoW and fairMode: true", async () => {
    const challenge = await createChallenge({
      secret: TEST_SECRET,
      difficulty: "impossible",
      powDifficulty: 2,
      fairMode: true,
      action: "gate",
    });

    expect(challenge.difficulty).toBe("impossible");
    expect(challenge.questions).toHaveLength(2);
    expect(challenge.questions.every((q) => q.difficulty === "impossible")).toBe(true);

    const pow = await solveProofOfWork(challenge.salt, challenge.powDifficulty);
    const verified = await verifyChallenge(
      {
        challenge: buildMeta(challenge),
        answers: challenge.questions.map((q) => ({
          questionId: q.id,
          optionId: q.options[0]!.id,
        })),
        pow,
        solveDurationMs: 5000,
      },
      { secret: TEST_SECRET, minQuestionTimeMs: 0, expectedAction: "gate" },
    );

    expect(verified.verified).toBe(false);
    expect(verified.token).toBeUndefined();
    expect(verified.failureReason).toBeTruthy();
  });

  it.each(["default store", "provided store"])(
    "allows one graded attempt per challenge with the %s and accepts a fresh challenge",
    async (storeMode) => {
      const onReject = vi.fn<(reason: VerifyChallengeRejectReason) => void>();
      const options = {
        secret: TEST_SECRET,
        minQuestionTimeMs: 0,
        onReject,
        ...(storeMode === "provided store" ? { challengeStore: new MemoryTokenStore() } : {}),
      };
      const questionId = "easy-room-forget";
      const makeChallenge = () => createChallenge({
        secret: TEST_SECRET,
        difficulty: "easy",
        questionIds: [questionId],
        questionCount: 1,
        powDifficulty: 1,
        fairMode: true,
      });
      const makeSubmission = async (challenge: ServerChallenge, label: string) => ({
        challenge: buildMeta(challenge),
        answers: [{ questionId, optionId: pickOptionId(challenge, questionId, label) }],
        pow: await solveProofOfWork(challenge.salt, challenge.powDifficulty),
        solveDurationMs: 1000,
      });

      const challenge = await makeChallenge();
      const rejectedSubmission = await makeSubmission(challenge, "Restart the operating system.");
      const results = await Promise.all([
        verifyChallenge(rejectedSubmission, options),
        verifyChallenge(rejectedSubmission, options),
      ]);
      expect(onReject.mock.calls.flat().sort()).toEqual(["challenge_replayed", "low_score"]);
      expect(results).toEqual(Array(2).fill({
        verified: false,
        humanityScore: 18.4,
        classification: "Unverified Session",
        traits: [],
        failureReason: "Verification could not be completed. Please try again.",
      }));

      const freshChallenge = await makeChallenge();
      const freshSubmission = await makeSubmission(freshChallenge, "Leave and re-enter.");
      const verified = await verifyChallenge(freshSubmission, options);
      expect(verified.verified).toBe(true);
      expect(verified.token).toMatch(/^hc_s1\./);
    },
  );

  it("enforces strong 16+ byte secrets, supports zero-downtime secret rotation, and strips hostname ports", async () => {
    // Rejects short (<16 bytes) or trivial single-character secrets
    await expect(createChallenge({ secret: "short-secret" })).rejects.toThrow(/16 bytes/i);
    await expect(createChallenge({ secret: "aaaaaaaaaaaaaaaaaaaa" })).rejects.toThrow(/entropy/i);

    // Port stripping in normalizeHostname()
    expect(normalizeHostname("Localhost:3000")).toBe("localhost");
    expect(normalizeHostname("Staging.Example.COM:8443")).toBe("staging.example.com");
    expect(normalizeHostname("[::1]:5173")).toBe("[::1]");
    expect(normalizeHostname("https://example.com")).toBeUndefined();

    // Challenge created under old secret verifies cleanly after rotation to [newSecret, oldSecret]
    const challenge = await createChallenge({
      secret: TEST_SECRET,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      powDifficulty: 0,
      fairMode: true,
      hostname: "localhost:5173",
      clientIp: "203.0.113.42",
    });
    expect(challenge.hostname).toBe("localhost");

    const rotatedSecrets = [ROTATED_NEW_SECRET, TEST_SECRET] as const;
    const verified = await verifyChallenge(
      {
        challenge: buildMeta(challenge),
        answers: [
          {
            questionId: "easy-room-forget",
            optionId: pickOptionId(challenge, "easy-room-forget", "Leave and re-enter"),
          },
        ],
        solveDurationMs: 1200,
        hostname: "localhost", // window.location.hostname without port matches server localhost:5173
      },
      {
        secret: rotatedSecrets,
        minQuestionTimeMs: 0,
        expectedHostname: "localhost:5173",
        expectedClientIp: "::ffff:203.0.113.42", // Dual-stack IPv4-mapped IPv6 matches IPv4
      },
    );
    expect(verified.verified).toBe(true);

    // Newly minted token is signed by primarySecret (ROTATED_NEW_SECRET) and bound to clientIp
    const checkWithNewOnly = await verifyToken(verified.token!, {
      secret: ROTATED_NEW_SECRET,
      expectedHostname: "localhost",
      expectedClientIp: "203.0.113.42",
    });
    expect(checkWithNewOnly.valid).toBe(true);

    // Redeeming from a different IP fails with ip_mismatch; no raw IP exists in token
    expect(atob(verified.token!.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))).not.toContain(
      "203.0.113.42",
    );
    const wrongIp = await verifyToken(verified.token!, {
      secret: ROTATED_NEW_SECRET,
      expectedClientIp: "198.51.100.99",
    });
    expect(wrongIp.valid).toBe(false);
    expect(wrongIp.reason).toBe("ip_mismatch");
  });

  it("supports createCaptchaVerifier(), customQuestions, requireTrustedEvents, mechanicalCheck timing, and onReject diagnostics", async () => {
    const customBank: Question[] = [
      {
        id: "custom-guild-check",
        category: "Guild Verification",
        difficulty: "easy",
        prompt: "What happens when the healer disconnects?",
        options: [
          { id: "wipe", label: "Immediate wipe and blame the tank.", scoreDelta: 15 },
          { id: "bot", label: "Execute automated healing macro.", scoreDelta: -20, botTrap: true },
        ],
      },
    ];

    const reasons: VerifyChallengeRejectReason[] = [];
    const verifier = createCaptchaVerifier({
      secret: TEST_SECRET,
      hostname: "indie.example:3000",
      action: "comment",
      customQuestions: customBank,
    });

    const challenge = await verifier.createChallenge({
      difficulty: "easy",
      questionCount: 1,
      powDifficulty: 0,
      mechanicalCheck: true,
      clientIp: "192.0.2.10",
    });
    expect(challenge.questions[0]!.id).toBe("custom-guild-check");
    expect(challenge.mechanicalCheck).toBe(true);

    const goodOptionId = pickOptionId(challenge, "custom-guild-check", "Immediate wipe");

    // 1. Untrusted DOM events rejected with "untrusted_events"
    const untrustedRes = await verifier.verifyChallenge(
      {
        challenge: buildMeta(challenge),
        answers: [{ questionId: "custom-guild-check", optionId: goodOptionId }],
        solveDurationMs: 2500,
        untrustedEvents: 2,
      },
      {
        minQuestionTimeMs: 0,
        requireTrustedEvents: true,
        expectedClientIp: "192.0.2.10",
        onReject: (r) => reasons.push(r),
      },
    );
    expect(untrustedRes.verified).toBe(false);
    expect(reasons).toContain("untrusted_events");

    // 2. Wrong IP rejected with "ip_mismatch"
    const ipMismatchRes = await verifier.verifyChallenge(
      {
        challenge: buildMeta(challenge),
        answers: [{ questionId: "custom-guild-check", optionId: goodOptionId }],
        solveDurationMs: 2500,
      },
      {
        minQuestionTimeMs: 0,
        expectedClientIp: "192.0.2.99",
        onReject: (r) => reasons.push(r),
      },
    );
    expect(ipMismatchRes.verified).toBe(false);
    expect(reasons).toContain("ip_mismatch");

    // 3. Valid verification succeeds once, then challenge replay & token replay are blocked by shared store
    const okRes = await verifier.verifyChallenge(
      {
        challenge: buildMeta(challenge),
        answers: [{ questionId: "custom-guild-check", optionId: goodOptionId }],
        solveDurationMs: 2500,
      },
      {
        minQuestionTimeMs: 0,
        expectedClientIp: "192.0.2.10",
        onReject: (r) => reasons.push(r),
      },
    );
    expect(okRes.verified).toBe(true);

    const replayedChal = await verifier.verifyChallenge(
      {
        challenge: buildMeta(challenge),
        answers: [{ questionId: "custom-guild-check", optionId: goodOptionId }],
        solveDurationMs: 2500,
      },
      {
        minQuestionTimeMs: 0,
        expectedClientIp: "192.0.2.10",
        onReject: (r) => reasons.push(r),
      },
    );
    expect(replayedChal.verified).toBe(false);
    expect(reasons).toContain("challenge_replayed");

    const tok1 = await verifier.verifyToken(okRes.token!, { expectedClientIp: "192.0.2.10" });
    expect(tok1.valid).toBe(true);
    const tok2 = await verifier.verifyToken(okRes.token!, { expectedClientIp: "192.0.2.10" });
    expect(tok2.valid).toBe(false);
    expect(tok2.reason).toBe("replayed");
  });
});
