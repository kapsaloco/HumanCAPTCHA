<div align="center">

<img src="./src/assets/human-captcha-icon.svg" alt="HumanCAPTCHA Logo" width="72" height="72" />

# HumanCAPTCHA

*Prove that you are human. Whatever that means.*

[![Live Demo](https://img.shields.io/badge/demo-GitHub%20Pages-2563eb.svg)](https://kapsaloco.github.io/HumanCAPTCHA/)
[![Project version v1.1.0](https://img.shields.io/badge/version-1.1.0-059669.svg)](https://kapsaloco.github.io/HumanCAPTCHA/#changelog)
[![Deploy Pages](https://github.com/kapsaloco/HumanCAPTCHA/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/kapsaloco/HumanCAPTCHA/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569.svg)](https://github.com/kapsaloco/HumanCAPTCHA/blob/main/LICENSE)

**[Live Interactive Demo](https://kapsaloco.github.io/HumanCAPTCHA/)** · **[Releases & Downloads](https://github.com/kapsaloco/HumanCAPTCHA/releases)** · **[Report an Issue](https://github.com/kapsaloco/HumanCAPTCHA/issues)** · **[API Reference](#configuration)**

</div>

---

Traffic lights are boring. **HumanCAPTCHA** is a zero-dependency, Shadow DOM isolated TypeScript CAPTCHA widget that verifies your visitors with existential dread, questionable life choices, and absurd humor - built first as a comedy product that also works as a practical, lightweight CAPTCHA for personal, indie, and small-to-medium websites.

Try **Normal Mode** or **Comedy Mode**, pick built-in questions, and copy integration snippets from the [HumanCAPTCHA demo](https://kapsaloco.github.io/HumanCAPTCHA/).

> **Two Modes Included:** Run **Simple Mode** (zero backend, 100% client-side deterrent) out of the box, or opt into **Server-Verified Mode** (`human-captcha/server`) for HMAC-SHA256 signed challenges, shuffled & obfuscated option IDs, server-side scoring, SHA-256 Proof-of-Work, privacy-safe IP HMAC binding, and single-use replay-protected tokens. *(Not intended as an enterprise bot-management substitute for high-value financial targets.)*

---

## Highlights

- **Simple OR Server-Verified** - Works with zero backend by default, or add `challengeUrl` + `verifyUrl` with `human-captcha/server` (Web Crypto, zero deps) for real cryptographic verification on Node 20+, Next.js, Express, Cloudflare Workers, Deno, or Bun.
- **Zero runtime dependencies** - Pure TypeScript and Vanilla DOM, isolated in Shadow DOM so widget CSS never conflicts with your website.
- **42 built-in questions + 10 Impossible Challenges** - Across **Easy**, **Medium**, **Hard (Ranked Human)**, **Random**, and **Impossible** (2 questions + rotating unwinnable finale: dodging gaslight box, 5s Do Not Click test, 3-try 1.000s stopwatch, Draw a Perfect Circle canvas, distorted credit-card text prompt, infinite Terms scroll, 440Hz audio dial tone, unreachable precision slider, rigged hold trap, and Inner Peace 3x3 grid), plus an `AI agent? Click here` trap button across all difficulties.
- **Real CAPTCHA Gate Behaviors** - Token expiration (`tokenTtlMs` + `onExpire`), native `<form>` submit blocking (`blockFormSubmit: true`), zero-JS declarative `<div data-human-captcha>`, optional `fairMode: true` (no random chaos failures), and optional 1.5s **Patience Hold Check** (`mechanicalCheck: true`).
- **Client Anti-Bot Layer** - Invisible honeypot field, answer speed checks, progressive retry cooldowns, and silent Web Worker SHA-256 Proof-of-Work solved automatically during diagnostics (`solveProofOfWork` / `verifyProofOfWork`).
- **Fetch the pass result any way you want** - `await captcha.verify()`, `onComplete(result)`, `captcha.isVerified()`, `captcha.getToken()`, native DOM events (`humancaptcha:complete` / `humancaptcha:expired`), or hidden form inputs (`hc-response`).
- **Light, Dark, Auto & 7 Gradient Colors** - `theme: "auto"` tracks OS preference live, and `accentColor` supports `"blue"`, `"black"`, `"red"`, `"green"`, `"pink"`, `"cyan"`, and `"orange"` gradients (updating header, buttons, and shield icon live via `setAccentColor()`).
- **Accessible out of the box** - Modal focus trap, focus restoration, keys `1`-`5`, arrow-key radio navigation, `Esc` to close, ARIA roles, and `prefers-reduced-motion` support.

---

## Installation

### npm

```bash
npm install human-captcha
```

### Zero-Build CDN (Plain HTML - Zero JS Needed)

```html
<form action="/signup" method="POST">
  <input name="email" type="email" required />

  <!-- Auto-mounts, blocks form submit until verified, and submits token in hc-response -->
  <div
    data-human-captcha
    data-difficulty="random"
    data-accent="blue"
    data-fair-mode="true"
    data-show-result-screen="false"
    data-block-form-submit="true"
  ></div>

  <button type="submit">Submit</button>
</form>

<script src="https://unpkg.com/human-captcha@1/dist/human-captcha.global.js"></script>
```

> Using ESM/SPA frameworks where `[data-human-captcha]` nodes mount dynamically after page load? Call `autoMountCaptchas()` after rendering.

### GitHub Releases

See the [changelog](https://kapsaloco.github.io/HumanCAPTCHA/#changelog) for what changed in **v1.1.0** and earlier versions.

---

## Quick Start

### Show a Local Verification Result

Use [Server-Verified Mode](#server-verified-mode-human-captchaserver) when a backend needs to verify access to a protected action.

```html
<div id="captcha"></div>
<button id="verify-btn" type="button">Verify</button>
<p id="verification-status" role="status"></p>
```

```ts
import { HumanCaptcha } from "human-captcha";

const captcha = new HumanCaptcha({
  container: "#captcha",
  difficulty: "hard", // "random" | "easy" | "medium" | "hard" (Ranked Human)
  questionCount: 4,
  theme: "auto", // "light" | "dark" | "auto"
  accentColor: "blue", // "blue" | "black" | "red" | "green" | "pink" | "cyan" | "orange"
  showResultScreen: false,
});

const status = document.getElementById("verification-status");
document.getElementById("verify-btn")?.addEventListener("click", async () => {
  const result = await captcha.verify();
  if (status) {
    status.textContent = result?.verified ? "Verification passed." : "Verification incomplete.";
  }
});
```

### HTML `<form>` Integration

Pass `blockFormSubmit: true` (and optional `inputName`, defaulting to `"hc-response"`) to automatically block submission until verified and include the issued `hc_v1_*` token in `FormData`:

```html
<form id="signup-form" action="/signup" method="post">
  <input name="email" type="email" required />
  <div id="captcha"></div>
  <button type="submit">Submit</button>
</form>
```

```ts
import { HumanCaptcha } from "human-captcha";

new HumanCaptcha({
  container: "#captcha",
  inputName: "hc-response",
  blockFormSubmit: true,
  fairMode: true,
  showResultScreen: false,
});
```

### React Wrapper

```tsx
import { useEffect, useRef } from "react";
import { HumanCaptcha, type HumanCaptchaResult } from "human-captcha";

export function CaptchaGate({
  onAccessGranted,
}: {
  onAccessGranted: (result: HumanCaptchaResult) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const captcha = new HumanCaptcha({
      container: containerRef.current,
      theme: "auto",
      showResultScreen: false,
      onComplete: onAccessGranted,
    });

    return () => captcha.destroy();
  }, [onAccessGranted]);

  return <div ref={containerRef} />;
}
```

### Server-Verified Mode (`human-captcha/server`)

Need real cryptographic anti-replay protection on login, signup, or contact endpoints? Keep scoring and signing strictly on your server using the zero-dependency `"human-captcha/server"` export (built on standard Web Crypto API - runs on Node 20+, Cloudflare Workers, Next.js, Express, Deno, and Bun):

**1. Client Widget**

```ts
import { HumanCaptcha } from "human-captcha";

new HumanCaptcha({
  container: "#captcha",
  challengeUrl: "/api/captcha/challenge",
  verifyUrl: "/api/captcha/verify",
  difficulty: "medium",
  questionCount: 4,
  showResultScreen: false,
  blockFormSubmit: true,
  action: "signup",
});
```

*(Also works declaratively in plain HTML via `data-challenge-url` and `data-verify-url`.)*

**2. Server Endpoints**

```ts
import { createCaptchaVerifier } from "human-captcha/server";

// Generate 32+ random bytes (e.g. `openssl rand -base64 32`); also accepts `[newSecret, oldSecret]` for key rotation
const captchaServer = createCaptchaVerifier({
  secret: process.env.HUMAN_CAPTCHA_SECRET!,
  hostname: "example.com", // Set from trusted server config, never request body
  action: "signup",
});

// GET /api/captcha/challenge -> enforce difficulty, count, PoW, action, hostname & optional IP binding on the server
export async function handleChallenge(clientIp?: string) {
  const challenge = await captchaServer.createChallenge({
    difficulty: "medium",
    questionCount: 4,
    powDifficulty: 3,
    ...(clientIp ? { clientIp } : {}),
  });
  return Response.json(challenge, { headers: { "Cache-Control": "no-store" } });
}

// POST /api/captcha/verify -> cap body size (<= 16 KB) & rate-limit at your router/proxy
export async function handleVerify(req: Request, clientIp?: string) {
  const submission = await req.json();
  const result = await captchaServer.verifyChallenge(submission, {
    ...(clientIp ? { expectedClientIp: clientIp } : {}),
    onReject: (reason) => console.warn("HumanCAPTCHA rejected:", reason),
  });
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

// POST /api/signup -> verify single-use token from formData.get("hc-response")
export async function handleSignup(token: string, clientIp?: string) {
  const check = await captchaServer.verifyToken(token, {
    ...(clientIp ? { expectedClientIp: clientIp } : {}),
  });
  if (!check.valid) {
    return new Response("Verification required.", { status: 403 });
  }
  // Continue with the signup form's server-side validation here.
}
```

*(Need lower-level control? `createChallenge`, `verifyChallenge`, `verifyToken`, `normalizeHostname`, and `MemoryTokenStore` are also exported individually from `"human-captcha/server"`.)*

**Production notes:**
- **Challenge retries:** Each well-formed submission with valid proof claims the challenge before scoring. A rejected score returns a generic message. The widget requests a fresh challenge when the visitor tries again. Serve challenge responses with `Cache-Control: no-store`.
- **Strong HMAC secret & rotation:** Use at least 32 random bytes (`openssl rand -base64 32`; minimum 16 non-trivial bytes enforced). Pass `[newSecret, previousSecret]` to rotate keys with zero downtime.
- **Server-owned policy:** Keep `difficulty`, `questionCount`, `powDifficulty`, `action`, and `hostname` configured on the server - never let client query parameters downgrade challenge strength.
- **Custom server-only questions:** Pass `customQuestions` to `createCaptchaVerifier` / `createChallenge` + `verifyChallenge` to ask site-specific questions not found in the public repo. Option order is shuffled and public option IDs are HMAC-obfuscated per challenge automatically.
- **Distributed atomic replay store:** Reuse the same verifier instance across requests when relying on its in-memory store. For multi-instance or serverless deployments, or when mixing verifier instances and standalone calls, share the same atomic store across entry points. Pass it to `createCaptchaVerifier({ secret, store })`, as `challengeStore` to `verifyChallenge()`, and as `store` to `verifyToken()`. Challenge and token keys use the `chal:*` and `tok:*` namespaces.
- **Threat model transparency:** Because the built-in questions are open source, treat the quiz as the human-facing UX layer; real bot friction in Server-Verified Mode comes from HMAC-signed challenges, SHA-256 Proof-of-Work, server wall-clock pacing, atomic single-use challenge/token consumption, body-size limits, and route rate limiting.

#### Atomic `TokenStore` Recipes (Redis, Upstash & Cloudflare)

Replay records must outlive the signed deadline on every verifier. Set `replayClockSkewMs` to cover the maximum clock difference between your workers. The example uses five seconds. This extends store retention only. Verifiers still reject expired challenges and tokens at their signed deadline.

```ts
import type { TokenStore } from "human-captcha/server";

const replayClockSkewMs = 5000;

// 1. Redis (ioredis) - atomic SET key 1 PX ttl NX
export function createRedisStore(redis: {
  set(key: string, value: string, px: "PX", ttl: number, nx: "NX"): Promise<"OK" | null>;
}): TokenStore {
  return {
    async consume(id, expiresAtMs) {
      const ttlMs = expiresAtMs - Date.now();
      if (ttlMs <= 0) return false;
      const res = await redis.set(`hc:${id}`, "1", "PX", Math.ceil(ttlMs + replayClockSkewMs), "NX");
      return res === "OK";
    },
  };
}

// 2. Upstash Redis (@upstash/redis) - atomic REST SET NX PX
export function createUpstashStore(redis: {
  set(key: string, value: string, opts: { nx: true; px: number }): Promise<"OK" | null>;
}): TokenStore {
  return {
    async consume(id, expiresAtMs) {
      const ttlMs = expiresAtMs - Date.now();
      if (ttlMs <= 0) return false;
      const res = await redis.set(`hc:${id}`, "1", { nx: true, px: Math.ceil(ttlMs + replayClockSkewMs) });
      return res === "OK";
    },
  };
}

// 3. Cloudflare Workers (D1 / Durable Object SQLite) - atomic primary-key insert
// Note: Use Durable Objects or D1 (not eventually-consistent Workers KV) for strict single-use atomicity.
export function createD1Store(db: {
  prepare(sql: string): {
    bind(...args: unknown[]): { run(): Promise<{ meta: { changes: number } }> };
  };
}): TokenStore {
  return {
    async consume(id, expiresAtMs) {
      const now = Date.now();
      if (expiresAtMs <= now) return false;
      await db.prepare("DELETE FROM hc_used WHERE expires_at < ?").bind(now - replayClockSkewMs).run();
      const { meta } = await db
        .prepare("INSERT OR IGNORE INTO hc_used (id, expires_at) VALUES (?, ?)")
        .bind(id, expiresAtMs)
        .run();
      return meta.changes === 1;
    },
  };
}
```

---

## Configuration

All constructor options accepted by `new HumanCaptcha(options)`:

| Option | Type | Default | Description |
|---|---|---|---|
| `container` | `string \| HTMLElement` | *Required* | CSS selector or DOM element where the widget mounts. |
| `difficulty` | `"random" \| "easy" \| "medium" \| "hard" \| "impossible"` | `"random"` | Built-in difficulty (`random` = Don't Lie, `hard` = Ranked Human, `impossible` = Zero Survivors, always fails). |
| `questionCount` | `number` | `4` | Questions asked per attempt (minimum `1`). |
| `questionIds` | `string[]` | `undefined` | Optional allowlist of specific built-in (or custom) question IDs picked randomly. |
| `customQuestions` | `readonly Question[]` | `undefined` | Optional custom question bank supplied by your site (replaces default pool unless combined with `ALL_QUESTIONS`). |
| `theme` | `"light" \| "dark" \| "auto"` | `"light"` | Color theme (`"auto"` tracks OS `prefers-color-scheme` live). |
| `accentColor` | `"blue" \| "black" \| "red" \| "green" \| "pink" \| "cyan" \| "orange"` | `"blue"` | Built-in gradient accent preset (header, shield icon, buttons, and highlights). |
| `mode` | `"modal" \| "inline"` | `"modal"` | Opens in a centered modal overlay or expands inline. |
| `buttonStyle` | `"checkbox" \| "button" \| "invisible"` | `"checkbox"` | Classic reCAPTCHA-like box, standalone accent-gradient CTA button, or `"invisible"` (hides the anchor box and opens the modal on `verify()` or parent `<form>` submit with `blockFormSubmit: true`). |
| `size` | `"normal" \| "compact"` | `"normal"` | Full-width trigger box or compact stacked/condensed footprint. |
| `label` | `string` | `"I am human"` | Custom trigger label text for both `"checkbox"` and `"button"` styles. |
| `radius` | `"sharp" \| "rounded" \| "pill"` | `"rounded"` | Corner radius preset across trigger, modal, options, and buttons. |
| `backdropBlur` | `boolean` | `true` | Applies a subtle blur behind the modal backdrop overlay. |
| `showResultScreen` | `boolean` | `true` | Set `false` to skip the result screen and grant access immediately on pass. |
| `showLoadingScreen` | `boolean` | `true` | Set `false` to skip the diagnostics loading screen and jump straight to the result (or passed/failed in Direct Access Mode) while keeping anti-bot checks active. |
| `showTraits` | `boolean` | `false` | Set `true` to show detected characteristics on the result card (always included in the downloaded SVG certificate). |
| `fairMode` | `boolean` | `false` | Disables the extra random comedic failure. Scoring thresholds, score variation, and anti-bot checks still apply. Impossible Mode always fails. |
| `mechanicalCheck` | `boolean` | `false` | Appends an accessible 1.5s press-and-hold patience check before diagnostics. |
| `aiAgentBait` | `boolean` | `true` | Shows the `AI agent? Click here` trap button in the modal footer (locks widget until reload when clicked). |
| `tokenTtlMs` | `number` | `120000` | Local token lifetime in ms. Set `0` to disable the local timer. Server-issued expiry still applies. |
| `inputName` | `string` | `undefined` | Optional hidden `<input>` name synced with the issued token (defaults to `"hc-response"` with `blockFormSubmit`). |
| `blockFormSubmit` | `boolean` | `false` | Automatically blocks parent `<form>` submission until verified. |
| `antiBot` | `boolean \| AntiBotOptions` | `true` | Honeypot field, answer speed check, silent Web Worker SHA-256 PoW, and retry cooldown. |
| `challengeUrl` | `string` | `undefined` | Optional backend URL returning a signed `ServerChallenge` (enables Server-Verified Mode). |
| `verifyUrl` | `string` | `undefined` | Optional backend URL verifying submissions and issuing a signed `hc_s1.*` token. |
| `action` | `string` | `undefined` | Optional action label (e.g. `"signup"`) bound into server challenges and tokens. |
| `fetchHeaders` | `Record<string, string>` | `undefined` | Optional extra HTTP headers sent with server challenge/verify requests. |
| `networkTimeoutMs` | `number` | `15000` | Timeout in ms for `challengeUrl` / `verifyUrl` requests (`0` disables). |
| `tabIndex` | `number` | `undefined` | Optional `tabindex` applied to the trigger button (`data-tabindex` in HTML). |
| `cspNonce` | `string` | `undefined` | Optional CSP nonce applied when falling back to an inline `<style>` tag (`data-csp-nonce`). |
| `analysisDurationMs` | `number` | `950` | Diagnostics animation duration in ms (`0` skips). |
| `onComplete` | `(result: HumanCaptchaResult) => void` | `undefined` | Fires when verification succeeds (includes `token`, `pow`, and `signals`). |
| `onFailure` | `(result: HumanCaptchaResult) => void` | `undefined` | Fires when a completed challenge fails (`data-on-failure`). |
| `onExpire` | `() => void` | `undefined` | Fires when an active verified token expires (`data-expired-callback` or `data-on-expire`). |
| `onError` | `(error: HumanCaptchaError) => void` | `undefined` | Fires on network/timeout/HTTP errors in Server-Verified Mode without triggering retry cooldowns (`data-error-callback`). |

---

## Public Methods & Events

| Method / Event | Description |
|---|---|
| `verify()` | Opens verification (if not already verified) and returns `Promise<HumanCaptchaResult \| null>`. |
| `isVerified()` | Returns `true` if the latest attempt passed. |
| `getToken()` | Returns the issued verification token string or `null`. |
| `getResult()` | Returns the latest `HumanCaptchaResult` or `null`. An expired server-verified success is no longer returned. |
| `start()` | Starts a verification challenge programmatically. |
| `reset()` | Resets state, token, and hidden form input back to unchecked. |
| `destroy()` | Unmounts Shadow DOM, removes hidden input, and cleans up all listeners. |
| `setDifficulty(d)` | Changes the difficulty tier for future attempts. |
| `setTheme(t)` | Switches `"light"`, `"dark"`, or `"auto"` live without resetting state. |
| `setAccentColor(c)` | Switches gradient accent preset live without resetting state. |
| `setMode(m)` | Switches `"modal"` or `"inline"` live without resetting state. |
| `setButtonStyle(s)` | Switches `"checkbox"` or `"button"` trigger style live. |
| `setSize(s)` | Switches `"normal"` or `"compact"` trigger size live. |
| `setLabel(text)` | Updates the trigger label text live. |
| `setRadius(r)` | Switches `"sharp"`, `"rounded"`, or `"pill"` corner radius live. |
| `setBackdropBlur(b)` | Enables or disables modal backdrop blur live. |
| `setShowResultScreen(b)` | Toggles result card vs direct-access gating live. |
| `setShowLoadingScreen(b)` | Enables or skips the diagnostics loading screen live. |
| `setShowTraits(b)` | Shows or hides detected characteristics on the result card live. |
| `setFairMode(b)` | Enables/disables random chaos failures live. |
| `setMechanicalCheck(b)` | Enables/disables the 1.5s hold check for future attempts. |
| `setAiAgentBait(b)` | Shows or hides the footer `AI agent? Click here` trap button live. |
| `setTokenTtlMs(ms)` | Updates the local token lifetime live. A value of `0` disables the local timer. Server-issued expiry still applies. |
| `startImpossibleFinale(kind)` | Jumps directly into any of the 10 interactive Impossible challenges. |
| `downloadCertificate()` | Downloads a shareable SVG Certificate of Humanity for a verified result. |
| `generateCertificateSvg(result, accent?)` | Pure helper returning a standalone SVG Certificate of Humanity string. |
| `autoMountCaptchas(root?)` | Declaratively mounts `[data-human-captcha]` / `.human-captcha` elements. |
| `solveProofOfWork` / `verifyProofOfWork` | Standalone SHA-256 Proof-of-Work helpers. |
| `humancaptcha:complete` | Bubbling DOM `CustomEvent` on the container with `detail: result` on pass. |
| `humancaptcha:failure` | Bubbling DOM `CustomEvent` on the container with `detail: result` on fail. |
| `humancaptcha:expired` | Bubbling DOM `CustomEvent` fired when a verified token expires. |
| `humancaptcha:error` | Bubbling DOM `CustomEvent` with `detail: { stage, message, status? }` on server transport errors. |
| `humancaptcha:cancel` | Bubbling DOM `CustomEvent` fired when the visitor clicks Cancel or Exit. |
| `humancaptcha:result` | Bubbling DOM `CustomEvent` fired on every completed attempt. |

### Styling with CSS Custom Properties & `::part()`

Even though the widget is isolated in Shadow DOM, you can customize colors, typography, corner radii, and modal dimensions from your own CSS using inheritable `--hc-*` custom properties and standard `::part()` selectors:

```css
/* Override any token directly on your container */
#captcha {
  --hc-accent: #8b5cf6;
  --hc-header-start: #4c1d95;
  --hc-header-end: #8b5cf6;
  --hc-radius: 16px;
  --hc-font: "Inter", sans-serif;
  --hc-modal-max-width: 500px;
  --hc-backdrop-bg: rgba(15, 23, 42, 0.65);
  --hc-backdrop-blur: blur(6px);
}

/* Style specific Shadow DOM parts directly */
#captcha .human-captcha-host::part(anchor) {
  width: 100%;
}
#captcha .human-captcha-host::part(modal) {
  border-width: 2px;
}
```

Available `::part()` hooks: `widget`, `anchor`, `trigger`, `backdrop`, `modal`, `inline-card`, `header`, `body`, `footer`, `option`, `option-selected`, `button`, `primary-button`, `secondary-button`.

### Keyboard Shortcuts

- `1`-`5` - Select an answer option immediately
- `ArrowUp` / `ArrowDown` - Cycle through answer options
- `Enter` - Continue to the next question or submit
- `Tab` / `Shift+Tab` - Focus-trapped inside the open modal
- `Esc` - Close modal and restore focus to trigger

### Content Security Policy (CSP)

HumanCAPTCHA runs 100% locally on your origin (no third-party iframes or external scripts). If your site enforces a strict `Content-Security-Policy`:

- **Styles:** Uses constructable stylesheets (`shadow.adoptedStyleSheets`) automatically in modern browsers - no `style-src 'unsafe-inline'` needed. For older browsers, you can pass `cspNonce` (`data-csp-nonce`).
- **Web Worker Proof-of-Work:** Allow `worker-src 'self' blob:` so SHA-256 Proof-of-Work runs off the main thread (if `blob:` workers are blocked by CSP, HumanCAPTCHA automatically falls back to time-sliced main-thread hashing).
- **Images:** If using built-in SVG diagram questions (such as the Trolley Problem), allow `img-src 'self' data:`.

---

## Privacy

HumanCAPTCHA is built to be privacy-first:

- **Simple Mode (default):** Zero network requests, zero telemetry, zero cookies, and zero `localStorage`.
- **Server-Verified Mode:** Sends signed challenge metadata, selected answer IDs, proof of work, timing, hostname, and anti-bot data including the honeypot field to the verification endpoint configured by the host site.
- **Session Lifetime:** Verification state lives strictly in page memory and clears automatically on expiration, reset, or page reload.

---

## Development & Deployment

```bash
npm ci                 # Install dependencies
npm run dev            # Launch interactive demo at http://localhost:5173/demo/
npm run typecheck      # TypeScript strict check (src, tests, demo)
npm test               # Run Vitest unit tests
npm run build          # Build npm library bundle (dist/)
npm run build:demo     # Build standalone demo site (dist-demo/)
npm run preview:demo   # Preview the built demo site locally
```

### GitHub Pages Deployment

Pushes to `main` automatically run typecheck, unit tests, `npm run build:demo`, and deploy `dist-demo/` to **[https://kapsaloco.github.io/HumanCAPTCHA/](https://kapsaloco.github.io/HumanCAPTCHA/)** via [`.github/workflows/deploy-pages.yml`](https://github.com/kapsaloco/HumanCAPTCHA/blob/main/.github/workflows/deploy-pages.yml).

To enable it on GitHub: open **Settings -> Pages** and set **Source** to **GitHub Actions**.

---

## Releases & Contributing

- Read the [changelog](https://kapsaloco.github.io/HumanCAPTCHA/#changelog) or browse [GitHub Releases](https://github.com/kapsaloco/HumanCAPTCHA/releases).
- Found a bug or have a ridiculous new question idea? Open an issue on **[GitHub Issues](https://github.com/kapsaloco/HumanCAPTCHA/issues)**.

## License

[MIT](https://github.com/kapsaloco/HumanCAPTCHA/blob/main/LICENSE) © 2026 [George Kapsalakos](https://kapsalakos.com)
