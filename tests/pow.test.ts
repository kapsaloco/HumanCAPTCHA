import { describe, expect, it } from "vitest";
import { solveProofOfWork, verifyProofOfWork } from "../src/core/pow";

describe("Proof-of-Work", () => {
  it("solves and verifies a SHA-256 Proof-of-Work challenge", async () => {
    const proof = await solveProofOfWork("HC-TEST-01", 2);

    expect(proof.salt).toBe("HC-TEST-01");
    expect(proof.difficulty).toBe(2);
    expect(proof.hash.startsWith("00")).toBe(true);
    expect(proof.hash).toHaveLength(64);
    expect(proof.nonce).toBeGreaterThanOrEqual(0);

    expect(await verifyProofOfWork(proof)).toBe(true);
    expect(await verifyProofOfWork({ ...proof, nonce: proof.nonce + 1 })).toBe(false);
    expect(await verifyProofOfWork({ ...proof, hash: "00" + "f".repeat(62) })).toBe(false);
  });

  it("supports difficulty 0 cleanly", async () => {
    const proof = await solveProofOfWork("HC-ZERO", 0);
    expect(proof.nonce).toBe(0);
    expect(await verifyProofOfWork(proof)).toBe(true);
  });

  it("rejects out-of-bounds difficulty, oversized salt, and malformed hashes without throwing", async () => {
    const valid = await solveProofOfWork("HC-BOUNDS", 1);

    expect(await verifyProofOfWork({ ...valid, difficulty: 999_999_999 })).toBe(false);
    expect(await verifyProofOfWork({ ...valid, difficulty: 65 })).toBe(false);
    expect(await verifyProofOfWork({ ...valid, difficulty: -1 })).toBe(false);
    expect(await verifyProofOfWork({ ...valid, salt: "" })).toBe(false);
    expect(await verifyProofOfWork({ ...valid, salt: "a".repeat(300) })).toBe(false);
    expect(await verifyProofOfWork({ ...valid, hash: "000" })).toBe(false);
  });
});
