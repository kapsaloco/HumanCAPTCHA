import type { ProofOfWorkResult } from "../types";

export const DEFAULT_POW_DIFFICULTY = 3;
const MAX_POW_VERIFY_DIFFICULTY = 64;
const MAX_POW_SALT_LENGTH = 256;
const MAIN_THREAD_SLICE_BUDGET_MS = 12;

function monotonicNow(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

/**
 * Pure-JS SHA-256 fallback used only in environments without Web Crypto
 * (such as insecure HTTP dev contexts or minimal test runtimes).
 */
function sha256FallbackHex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 =
        ((w[i - 15]! >>> 7) | (w[i - 15]! << 25)) ^
        ((w[i - 15]! >>> 18) | (w[i - 15]! << 14)) ^
        (w[i - 15]! >>> 3);
      const s1 =
        ((w[i - 2]! >>> 17) | (w[i - 2]! << 15)) ^
        ((w[i - 2]! >>> 19) | (w[i - 2]! << 13)) ^
        (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + k[i]! + w[i]!) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, "0"))
    .join("");
}

async function sha256Hex(message: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle && typeof subtle.digest === "function") {
    const data = new TextEncoder().encode(message);
    const buffer = await subtle.digest("SHA-256", data);
    return bytesToHex(new Uint8Array(buffer));
  }
  return sha256FallbackHex(message);
}

const WORKER_SCRIPT = `
self.onmessage = async (event) => {
  const { salt, difficulty } = event.data;
  const prefix = "0".repeat(difficulty);
  const encoder = new TextEncoder();
  const nowFn = typeof performance !== "undefined" && typeof performance.now === "function"
    ? () => performance.now()
    : () => Date.now();
  const start = nowFn();
  let nonce = 0;

  while (true) {
    const data = encoder.encode(salt + ":" + nonce);
    const buf = await crypto.subtle.digest("SHA-256", data);
    const bytes = new Uint8Array(buf);
    let hex = "";
    for (let i = 0; i < bytes.length; i += 1) {
      hex += bytes[i].toString(16).padStart(2, "0");
    }
    if (hex.startsWith(prefix)) {
      self.postMessage({
        salt,
        nonce,
        hash: hex,
        difficulty,
        durationMs: Math.max(0, Math.round(nowFn() - start)),
      });
      return;
    }
    nonce += 1;
  }
};
`;

function solveInWorker(
  salt: string,
  difficulty: number,
  signal?: AbortSignal,
): Promise<ProofOfWorkResult | null> {
  if (
    typeof Worker === "undefined" ||
    typeof Blob === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function" ||
    !globalThis.crypto?.subtle
  ) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    let url = "";
    let worker: Worker | null = null;
    let settled = false;

    const cleanup = () => {
      if (worker) {
        worker.terminate();
        worker = null;
      }
      if (url) {
        URL.revokeObjectURL(url);
        url = "";
      }
    };

    const finish = (value: ProofOfWorkResult | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };

    if (signal?.aborted) {
      finish(null);
      return;
    }

    const onAbort = () => finish(null);
    signal?.addEventListener("abort", onAbort, { once: true });

    try {
      const blob = new Blob([WORKER_SCRIPT], { type: "application/javascript" });
      url = URL.createObjectURL(blob);
      worker = new Worker(url);
      worker.onmessage = (event: MessageEvent<ProofOfWorkResult>) => {
        signal?.removeEventListener("abort", onAbort);
        finish(event.data);
      };
      worker.onerror = () => {
        signal?.removeEventListener("abort", onAbort);
        finish(null);
      };
      worker.postMessage({ salt, difficulty });
    } catch {
      signal?.removeEventListener("abort", onAbort);
      finish(null);
    }
  });
}

/**
 * Solves a lightweight SHA-256 Proof-of-Work challenge where SHA-256(`${salt}:${nonce}`)
 * starts with `difficulty` hex zero characters. Uses a Web Worker when available.
 */
export async function solveProofOfWork(
  salt: string,
  difficulty = DEFAULT_POW_DIFFICULTY,
  signal?: AbortSignal,
): Promise<ProofOfWorkResult> {
  const rawDifficulty = Number.isFinite(difficulty) ? difficulty : DEFAULT_POW_DIFFICULTY;
  const clampedDifficulty = Math.max(0, Math.min(6, Math.floor(rawDifficulty)));
  const start = monotonicNow();

  if (clampedDifficulty === 0) {
    const hash = await sha256Hex(`${salt}:0`);
    return {
      salt,
      nonce: 0,
      hash,
      difficulty: 0,
      durationMs: Math.max(0, Math.round(monotonicNow() - start)),
    };
  }

  const workerResult = await solveInWorker(salt, clampedDifficulty, signal);
  if (workerResult) {
    return workerResult;
  }

  const prefix = "0".repeat(clampedDifficulty);
  let nonce = 0;
  let sliceStart = monotonicNow();

  while (true) {
    if (signal?.aborted) {
      throw new Error("HumanCaptcha: Proof-of-Work aborted.");
    }
    const hash = await sha256Hex(`${salt}:${nonce}`);
    if (hash.startsWith(prefix)) {
      return {
        salt,
        nonce,
        hash,
        difficulty: clampedDifficulty,
        durationMs: Math.max(0, Math.round(monotonicNow() - start)),
      };
    }
    nonce += 1;
    // Yield based on a 12ms frame slice budget so UI stays smooth without 4ms setTimeout clamping every 128 hashes
    if (nonce % 64 === 0 && monotonicNow() - sliceStart >= MAIN_THREAD_SLICE_BUDGET_MS) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      sliceStart = monotonicNow();
    }
  }
}

/**
 * Verifies a ProofOfWorkResult by recomputing SHA-256(`${salt}:${nonce}`).
 */
export async function verifyProofOfWork(proof: ProofOfWorkResult): Promise<boolean> {
  if (
    !proof ||
    typeof proof.salt !== "string" ||
    proof.salt.length === 0 ||
    proof.salt.length > MAX_POW_SALT_LENGTH ||
    !Number.isInteger(proof.nonce) ||
    proof.nonce < 0 ||
    !Number.isInteger(proof.difficulty) ||
    proof.difficulty < 0 ||
    proof.difficulty > MAX_POW_VERIFY_DIFFICULTY ||
    typeof proof.hash !== "string" ||
    proof.hash.length !== 64
  ) {
    return false;
  }

  const expected = await sha256Hex(`${proof.salt}:${proof.nonce}`);
  const prefix = "0".repeat(proof.difficulty);
  return expected === proof.hash && expected.startsWith(prefix);
}
