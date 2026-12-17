import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ACCENT_COLORS,
  autoMountCaptchas,
  DIFFICULTY_META,
  evaluateHumanity,
  generateCertificateSvg,
  getCaptchaInstance,
  HumanCaptcha,
  VERSION,
  type HumanCaptchaResult,
  type ServerVerifySubmission,
} from "../src/index";
import { createChallenge, verifyChallenge, verifyToken } from "../src/server/index";
import { computeCircularity } from "../src/ui/impossible";

function createContainer(id = "captcha"): HTMLDivElement {
  const div = document.createElement("div");
  div.id = id;
  document.body.appendChild(div);
  return div;
}

function getShadowRoot(container: HTMLElement): ShadowRoot {
  const host = container.querySelector(".human-captcha-host");
  expect(host).not.toBeNull();
  expect(host?.shadowRoot).not.toBeNull();
  return host!.shadowRoot!;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("HumanCaptcha", () => {
  it("mounts into a CSS selector container inside an isolated Shadow DOM", () => {
    const container = createContainer("my-captcha");
    const captcha = new HumanCaptcha({ container: "#my-captcha" });

    const shadow = getShadowRoot(container);
    expect(shadow.querySelector("style")?.textContent).toContain(".hc-widget");
    expect(shadow.querySelector('[data-hc-action="start"]')?.textContent).toContain("I am human");

    captcha.destroy();
    expect(container.children.length).toBe(0);
  });

  it("mounts directly into an HTMLElement and supports re-mounting after destroy", () => {
    const container = createContainer();

    const first = new HumanCaptcha({ container, theme: "dark" });
    expect(getShadowRoot(container).querySelector(".hc-widget")?.getAttribute("data-theme")).toBe("dark");
    first.destroy();

    const second = new HumanCaptcha({ container, theme: "light" });
    expect(getShadowRoot(container).querySelector(".hc-widget")?.getAttribute("data-theme")).toBe("light");
    second.destroy();
  });

  it("throws a clear error when the selector container does not exist", () => {
    expect(() => new HumanCaptcha({ container: "#does-not-exist" })).toThrow(/not found/i);
  });

  it("defaults to random difficulty and 4 questions, going straight from click to Question 1", () => {
    const container = createContainer();
    const captcha = new HumanCaptcha({ container, analysisDurationMs: 0 });
    const shadow = getShadowRoot(container);

    shadow.querySelector<HTMLButtonElement>('[data-hc-action="start"]')?.click();
    expect(shadow.querySelector('[data-hc-backdrop="true"]')).not.toBeNull();
    expect(shadow.textContent).toContain("Don't Lie");
    expect(shadow.textContent).toContain("Question 1 of 4");
    expect(shadow.querySelector(".hc-footer")?.textContent).not.toMatch(/parody/i);
    expect(shadow.textContent).not.toMatch(/SESSION HC-/i);
    expect(VERSION).toBe("1.1.0");

    captcha.destroy();
  });

  it("opens as a modal keeping the checkbox anchored, completes flow, and supports closing to anchored status", () => {
    const container = createContainer();
    const onComplete = vi.fn<(result: HumanCaptchaResult) => void>();
    const onFailure = vi.fn<(result: HumanCaptchaResult) => void>();

    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionCount: 2,
      analysisDurationMs: 0,
      onComplete,
      onFailure,
    });

    const shadow = getShadowRoot(container);

    // 1. Click "I am human" -> goes straight to Question 1 of 2 inside modal
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="start"]')?.click();
    expect(shadow.querySelector('[data-hc-backdrop="true"]')).not.toBeNull();
    expect(shadow.querySelector(".hc-anchor")).not.toBeNull();
    expect(shadow.textContent).toContain("Question 1 of 2");

    const nextDisabled = shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]');
    expect(nextDisabled?.disabled).toBe(true);

    // Select first option and continue to Question 2
    shadow.querySelector<HTMLButtonElement>("[data-hc-option]")?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();
    expect(shadow.textContent).toContain("Question 2 of 2");

    // Test Back navigation
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="prev"]')?.click();
    expect(shadow.textContent).toContain("Question 1 of 2");
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

    // Answer Question 2 and submit
    shadow.querySelector<HTMLButtonElement>("[data-hc-option]")?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

    // Circular score gauge renders without Verdict banner
    expect(shadow.querySelector(".hc-gauge-svg")).not.toBeNull();
    expect(shadow.querySelector(".hc-verdict")).toBeNull();
    expect(shadow.textContent).not.toContain("Verdict:");
    const result = captcha.getResult();
    expect(result).not.toBeNull();
    expect(result?.attempts).toBe(1);
    expect(onComplete.mock.calls.length + onFailure.mock.calls.length).toBe(1);

    // Closing modal returns to anchored box displaying the result status
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="close"]')?.click();
    expect(shadow.querySelector('[data-hc-backdrop="true"]')).toBeNull();
    expect(shadow.querySelector(".hc-anchor")).not.toBeNull();

    // Reset clears result and returns to idle unchecked state
    captcha.reset();
    expect(captcha.getResult()).toBeNull();
    expect(shadow.querySelector('[data-hc-action="start"]')).not.toBeNull();

    captcha.destroy();
  });

  it("restricts questions to admin-selected questionIds and respects questionCount", () => {
    const container = createContainer();
    const captcha = new HumanCaptcha({
      container,
      questionIds: ["easy-you-too", "hard-what-is-god"],
      questionCount: 2,
      analysisDurationMs: 0,
    });

    const shadow = getShadowRoot(container);
    captcha.start();

    expect(shadow.textContent).toContain("Don't Lie");
    expect(shadow.textContent).not.toContain("Custom Selection");
    expect(shadow.textContent).toContain("Question 1 of 2");

    const allowedPrompts = [
      'Someone says, "Enjoy your meal." How do you respond?',
      "What is God?",
    ];
    const q1Prompt = shadow.querySelector(".hc-prompt")?.textContent ?? "";
    expect(allowedPrompts).toContain(q1Prompt);

    shadow.querySelector<HTMLButtonElement>("[data-hc-option]")?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

    const q2Prompt = shadow.querySelector(".hc-prompt")?.textContent ?? "";
    expect(allowedPrompts).toContain(q2Prompt);
    expect(q2Prompt).not.toBe(q1Prompt);

    captcha.destroy();
  });

  it("supports keyboard shortcuts (1-5 to select, Enter to continue, Escape to close)", () => {
    const container = createContainer();
    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionCount: 1,
      analysisDurationMs: 0,
    });

    const shadow = getShadowRoot(container);
    captcha.start();

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
    expect(shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.disabled).toBe(false);

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(captcha.getResult()).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(shadow.querySelector('[data-hc-backdrop="true"]')).toBeNull();

    captcha.destroy();
  });

  it("displays live diagnostics checklist during analysis when analysisDurationMs > 0", () => {
    vi.useFakeTimers();
    const container = createContainer();
    const onDone = vi.fn();

    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionCount: 1,
      analysisDurationMs: 1200,
      onComplete: onDone,
      onFailure: onDone,
    });

    const shadow = getShadowRoot(container);
    captcha.start();
    shadow.querySelector<HTMLButtonElement>("[data-hc-option]")?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

    expect(shadow.querySelector(".hc-analyzing")).not.toBeNull();
    expect(shadow.querySelectorAll(".hc-check-item").length).toBe(1);
    expect(shadow.querySelector(".hc-analyzing-pct")?.textContent).toBe("22%");
    expect(captcha.getResult()).toBeNull();

    vi.advanceTimersByTime(450);
    expect(shadow.querySelector(".hc-analyzing-pct")?.textContent).toBe("64%");
    vi.advanceTimersByTime(450);
    expect(shadow.querySelector(".hc-analyzing-pct")?.textContent).toBe("92%");

    vi.advanceTimersByTime(300);
    expect(captcha.getResult()).not.toBeNull();
    expect(onDone).toHaveBeenCalledTimes(1);

    captcha.destroy();
  });

  it("skips the loading screen when showLoadingScreen is false while keeping anti-bot checks intact", () => {
    vi.useFakeTimers();

    // 1. Jumps straight to result card (with showResultScreen: true) without showing .hc-analyzing
    const c1 = createContainer("skip-loading-result");
    const cap1 = new HumanCaptcha({
      container: c1,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      fairMode: true,
      antiBot: false,
      analysisDurationMs: 1200,
      showLoadingScreen: false,
    });
    const s1 = getShadowRoot(c1);
    cap1.start();
    s1.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
    s1.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();
    expect(s1.querySelector(".hc-analyzing")).toBeNull();
    expect(cap1.isVerified()).toBe(true);
    expect(s1.textContent).toContain("Humanity Verified");
    cap1.destroy();

    // 2. Jumps straight to verified anchor when paired with showResultScreen: false, and live setter works
    const c2 = createContainer("skip-loading-direct");
    const cap2 = new HumanCaptcha({
      container: c2,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      fairMode: true,
      antiBot: false,
      analysisDurationMs: 1200,
      showResultScreen: false,
    });
    cap2.setShowLoadingScreen(false);
    const s2 = getShadowRoot(c2);
    cap2.start();
    s2.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
    s2.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();
    expect(s2.querySelector(".hc-analyzing")).toBeNull();
    expect(s2.querySelector('[data-hc-backdrop="true"]')).toBeNull();
    expect(cap2.isVerified()).toBe(true);
    cap2.destroy();

    // 3. Declarative data-show-loading-screen="false" with default antiBot still enforces speed check
    const host = document.createElement("div");
    host.setAttribute("data-human-captcha", "");
    host.setAttribute("data-difficulty", "easy");
    host.setAttribute("data-question-count", "1");
    host.setAttribute("data-fair-mode", "true");
    host.setAttribute("data-show-loading-screen", "false");
    document.body.appendChild(host);

    const [mounted] = autoMountCaptchas(document);
    expect(mounted).toBeDefined();
    mounted!.start();
    const s3 = getShadowRoot(host);
    // Answered instantly (0ms < default 280ms minQuestionTimeMs) -> rejected as tooFast without loading screen
    s3.querySelector<HTMLButtonElement>("[data-hc-option]")?.click();
    s3.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();
    expect(s3.querySelector(".hc-analyzing")).toBeNull();
    expect(mounted!.getResult()?.signals?.tooFast).toBe(true);
    mounted!.destroy();
  });

  it("supports inline mode with built-in question selection", () => {
    const container = createContainer();

    const captcha = new HumanCaptcha({
      container,
      mode: "inline",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      analysisDurationMs: 0,
    });

    captcha.start();
    const shadow = getShadowRoot(container);
    expect(shadow.querySelector('[data-hc-backdrop="true"]')).toBeNull();
    expect(shadow.querySelector(".hc-card--inline")).not.toBeNull();
    expect(shadow.textContent).toContain("You enter a room and forget why. What do you do?");

    captcha.destroy();
  });

  it("supports accessible dialog attributes, progressbar ARIA, clean anchor branding, and arrow-key radiogroup navigation", () => {
    const container = createContainer();
    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionCount: 2,
      analysisDurationMs: 0,
    });

    const shadow = getShadowRoot(container);

    // Widget UI stays clean without Privacy/Terms links or personal author attribution
    expect(shadow.querySelector('[data-hc-action="privacy"]')).toBeNull();
    expect(shadow.querySelector('[data-hc-action="terms"]')).toBeNull();
    expect(shadow.querySelector('[data-hc-legal-backdrop="true"]')).toBeNull();
    expect(shadow.textContent).not.toMatch(/kapsalakos/i);

    // Start verification and verify dialog ARIA + progressbar
    captcha.start();
    const dialog = shadow.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(dialog?.getAttribute("aria-labelledby")).toBe("hc-dialog-title");
    expect(shadow.querySelector("#hc-dialog-title")?.textContent).toBe("HumanCAPTCHA");

    const progress = shadow.querySelector<HTMLElement>('[role="progressbar"]');
    expect(progress?.getAttribute("aria-valuenow")).toBe("50");

    // ArrowDown selects the first option and ArrowDown again advances to second option
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    const optionsAfterFirst = shadow.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    expect(optionsAfterFirst[0]?.getAttribute("aria-checked")).toBe("true");

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    const optionsAfterSecond = shadow.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    expect(optionsAfterSecond[1]?.getAttribute("aria-checked")).toBe("true");

    captcha.destroy();
  });

  it("syncs hidden form input, reports isVerified(), and cleans up on reset/destroy", () => {
    const form = document.createElement("form");
    const container = document.createElement("div");
    form.appendChild(container);
    document.body.appendChild(form);

    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      fairMode: true,
      inputName: "human-captcha-verified",
      analysisDurationMs: 0,
    });

    const hiddenInput = container.querySelector<HTMLInputElement>(
      'input[type="hidden"][name="human-captcha-verified"]',
    );
    expect(hiddenInput).not.toBeNull();
    expect(hiddenInput?.value).toBe("");
    expect(captcha.isVerified()).toBe(false);

    const shadow = getShadowRoot(container);
    captcha.start();
    shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

    const verified = captcha.isVerified();
    const expectedToken = verified ? captcha.getToken() : "";
    expect(verified).toBe(true);
    expect(hiddenInput?.value).toBe(expectedToken);
    expect(new FormData(form).get("human-captcha-verified")).toBe(expectedToken);

    captcha.reset();
    expect(captcha.isVerified()).toBe(false);
    expect(hiddenInput?.value).toBe("");

    captcha.destroy();
    expect(container.querySelector('input[name="human-captcha-verified"]')).toBeNull();
  });

  it("supports theme: 'auto' via matchMedia and live setTheme()/setMode() without losing state", () => {
    let darkMatches = true;
    const listeners = new Set<() => void>();
    const originalMatchMedia = window.matchMedia;

    window.matchMedia = vi.fn().mockImplementation(() => ({
      get matches() {
        return darkMatches;
      },
      media: "(prefers-color-scheme: dark)",
      addEventListener: (_event: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_event: string, cb: () => void) => listeners.delete(cb),
    })) as unknown as typeof window.matchMedia;

    try {
      const container = createContainer();
      const captcha = new HumanCaptcha({
        container,
        difficulty: "hard",
        theme: "auto",
        mode: "modal",
        questionCount: 1,
        analysisDurationMs: 0,
      });

      const shadow = getShadowRoot(container);
      expect(shadow.querySelector(".hc-widget")?.getAttribute("data-theme")).toBe("dark");
      expect(DIFFICULTY_META.hard.subtitle).toBe("Ranked Human");

      // Simulate OS switching from dark to light
      darkMatches = false;
      listeners.forEach((cb) => cb());
      expect(shadow.querySelector(".hc-widget")?.getAttribute("data-theme")).toBe("light");

      // Start challenge and switch theme + mode live without losing active question
      captcha.start();
      expect(shadow.textContent).toContain("Don't Lie");
      expect(shadow.textContent).not.toContain("Ranked Human");
      expect(shadow.querySelector('[data-hc-backdrop="true"]')).not.toBeNull();

      captcha.setTheme("dark");
      expect(shadow.querySelector(".hc-widget")?.getAttribute("data-theme")).toBe("dark");
      expect(listeners.size).toBe(0);

      captcha.setMode("inline");
      expect(shadow.querySelector('[data-hc-backdrop="true"]')).toBeNull();
      expect(shadow.querySelector(".hc-card--inline")).not.toBeNull();
      expect(shadow.textContent).toContain("Question 1 of 1");

      captcha.destroy();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it("supports showResultScreen: false (direct access mode), await verify(), getToken(), and DOM events", async () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.7);
    try {
      const container = createContainer();
      const onComplete = vi.fn<(result: HumanCaptchaResult) => void>();
      const domEvents: HumanCaptchaResult[] = [];
      container.addEventListener("humancaptcha:complete", (event) => {
        domEvents.push((event as CustomEvent<HumanCaptchaResult>).detail);
      });

      const captcha = new HumanCaptcha({
        container,
        difficulty: "easy",
        questionIds: ["easy-room-forget"],
        questionCount: 1,
        fairMode: true,
        showResultScreen: false,
        analysisDurationMs: 0,
        onComplete,
      });

      const shadow = getShadowRoot(container);
      expect(captcha.getToken()).toBeNull();

      // Await verify() programmatically
      const verifyPromise = captcha.verify();
      expect(shadow.querySelector('[data-hc-backdrop="true"]')).not.toBeNull();

      shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
      shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

      const result = await verifyPromise;
      expect(result?.verified).toBe(true);
      expect(result?.token).toMatch(/^hc_v1_/);
      expect(captcha.getToken()).toBe(result?.token);
      expect(captcha.isVerified()).toBe(true);
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(domEvents.length).toBe(1);

      // Result screen is skipped - modal closes directly to green verified anchor
      expect(shadow.querySelector('[data-hc-backdrop="true"]')).toBeNull();
      expect(shadow.querySelector(".hc-gauge-svg")).toBeNull();
      expect(shadow.querySelector(".hc-anchor--verified")).not.toBeNull();
      expect(shadow.textContent).toContain("Verified");

      // Calling verify() again resolves immediately with the existing verified result
      const cached = await captcha.verify();
      expect(cached?.token).toBe(result?.token);

      // Resetting and cancelling verify() resolves cleanly to null
      captcha.reset();
      expect(captcha.getToken()).toBeNull();
      const cancelledPromise = captcha.verify();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      expect(await cancelledPromise).toBeNull();

      captcha.destroy();
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("sanitizes non-finite numeric options and unknown questionIds safely", () => {
    const container = createContainer();

    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionCount: Number.NaN,
      analysisDurationMs: Number.NEGATIVE_INFINITY,
      questionIds: ["does-not-exist"],
    });

    const shadow = getShadowRoot(container);
    captcha.start();

    expect(shadow.textContent).toContain("Question 1 of 4");

    captcha.destroy();
  });

  it("supports all 7 accentColor gradient presets and live setAccentColor() without resetting state", () => {
    expect(ACCENT_COLORS).toEqual(["blue", "black", "red", "green", "pink", "cyan", "orange"]);

    const container = createContainer();
    const captcha = new HumanCaptcha({
      container,
      accentColor: "red",
      questionCount: 1,
      analysisDurationMs: 0,
    });

    const shadow = getShadowRoot(container);
    expect(shadow.querySelector(".hc-widget")?.getAttribute("data-accent")).toBe("red");
    expect(shadow.querySelector(".hc-shield-base")).not.toBeNull();

    // Start challenge and switch color live without losing active question
    captcha.start();
    expect(shadow.textContent).toContain("Question 1 of 1");

    captcha.setAccentColor("green");
    expect(shadow.querySelector(".hc-widget")?.getAttribute("data-accent")).toBe("green");
    expect(shadow.textContent).toContain("Question 1 of 1");

    captcha.setAccentColor("black");
    expect(shadow.querySelector(".hc-widget")?.getAttribute("data-accent")).toBe("black");

    captcha.destroy();
  });

  it("expires verified tokens after tokenTtlMs, clears hidden input, and fires onExpire + DOM event", () => {
    vi.useFakeTimers();
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.7);
    try {
      const container = createContainer();
      const onExpire = vi.fn();
      const expiredEvents: Event[] = [];
      container.addEventListener("humancaptcha:expired", (event) => expiredEvents.push(event));

      const captcha = new HumanCaptcha({
        container,
        difficulty: "easy",
        questionIds: ["easy-room-forget"],
        questionCount: 1,
        fairMode: true,
        tokenTtlMs: 5000,
        inputName: "hc-response",
        analysisDurationMs: 0,
        onExpire,
      });

      const shadow = getShadowRoot(container);
      captcha.start();
      shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
      shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

      expect(captcha.isVerified()).toBe(true);
      expect(captcha.getToken()).toMatch(/^hc_v1_/);
      expect(captcha.getResult()?.expiresAt).toBeTruthy();

      const hiddenInput = container.querySelector<HTMLInputElement>('input[name="hc-response"]');
      expect(hiddenInput?.value).toBe(captcha.getToken());

      // Advance past TTL -> token expires
      vi.advanceTimersByTime(5000);
      expect(captcha.isVerified()).toBe(false);
      expect(captcha.getToken()).toBeNull();
      expect(hiddenInput?.value).toBe("");
      expect(onExpire).toHaveBeenCalledTimes(1);
      expect(expiredEvents.length).toBe(1);
      expect(shadow.querySelector(".hc-anchor--expired")).not.toBeNull();
      expect(shadow.textContent).toContain("Verification expired");

      captcha.destroy();
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("enforces fairMode (no random chaos fail), honeypot rejection, and retry cooldown", () => {
    // Low RNG (0.01) normally triggers chaosFailChance on hard, but fairMode disables it
    const fairResult = evaluateHumanity(
      [{ questionId: "q1", optionId: "a", label: "Good", scoreDelta: 25 }],
      "hard",
      1,
      () => 0.01,
      { fairMode: true },
    );
    expect(fairResult.verified).toBe(true);

    // Honeypot triggered rejects immediately and builds retry cooldown after 2 failures
    const container = createContainer();
    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      fairMode: true,
      analysisDurationMs: 0,
      antiBot: { honeypot: true, maxFailuresBeforeCooldown: 2, cooldownMs: 4000 },
    });

    const honeypot = container.querySelector<HTMLInputElement>('[data-hc-honeypot="true"]');
    expect(honeypot).not.toBeNull();
    honeypot!.value = "http://spam-bot.invalid";

    const shadow = getShadowRoot(container);

    // Attempt 1 -> rejected due to honeypot
    captcha.start();
    shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();
    expect(captcha.isVerified()).toBe(false);
    expect(captcha.getResult()?.signals?.honeypotTriggered).toBe(true);
    expect(shadow.textContent).not.toMatch(/honeypot/i);

    // Attempt 2 -> triggers cooldown
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="retry"]')?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();
    const retryBtn = shadow.querySelector<HTMLButtonElement>('[data-hc-action="retry"]');
    expect(retryBtn?.disabled).toBe(true);
    expect(retryBtn?.textContent).toMatch(/Wait \d+s to Retry/);

    captcha.destroy();
  });

  it("blocks parent form submit until verified when blockFormSubmit is true", async () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.7);
    try {
      const form = document.createElement("form");
      const container = document.createElement("div");
      form.appendChild(container);
      document.body.appendChild(form);

      const captcha = new HumanCaptcha({
        container,
        difficulty: "easy",
        questionIds: ["easy-room-forget"],
        questionCount: 1,
        fairMode: true,
        blockFormSubmit: true,
        showResultScreen: false,
        analysisDurationMs: 0,
      });

      const shadow = getShadowRoot(container);

      // Unverified submit is blocked and displays inline alert
      const blockedEvent = new Event("submit", { bubbles: true, cancelable: true });
      form.dispatchEvent(blockedEvent);
      expect(blockedEvent.defaultPrevented).toBe(true);
      expect(shadow.querySelector(".hc-anchor-notice")).not.toBeNull();

      // Complete verification -> submit succeeds with hc-response token
      captcha.start();
      shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
      shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

      expect(captcha.isVerified()).toBe(true);
      const allowedEvent = new Event("submit", { bubbles: true, cancelable: true });
      form.dispatchEvent(allowedEvent);
      expect(allowedEvent.defaultPrevented).toBe(false);
      const submittedFields = Object.fromEntries(new FormData(form).entries());
      expect(submittedFields["hc-response"]).toBe(captcha.getToken());
      // Honeypot field must be detached from FormData so strict backend validators never fail
      expect("hc_hp_website" in submittedFields).toBe(false);

      // Native form.reset() automatically resets widget verification state and clears token
      form.reset();
      await Promise.resolve();
      expect(captcha.isVerified()).toBe(false);
      expect(captcha.getToken()).toBeNull();
      expect(new FormData(form).get("hc-response")).toBe("");

      captcha.destroy();
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("runs the interactive mechanicalCheck hold step and warns on early release", () => {
    vi.useFakeTimers();
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.7);
    try {
      const container = createContainer();
      const captcha = new HumanCaptcha({
        container,
        difficulty: "easy",
        questionIds: ["easy-room-forget"],
        questionCount: 1,
        fairMode: true,
        mechanicalCheck: true,
        analysisDurationMs: 0,
      });

      const shadow = getShadowRoot(container);
      captcha.start();
      shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
      shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

      // Now on mechanical hold step
      const holdBtn = shadow.querySelector<HTMLButtonElement>('[data-hc-action="hold"]');
      expect(holdBtn).not.toBeNull();
      expect(shadow.textContent).toContain("Patience Check");

      // Pressing Space and releasing too early shows warning
      holdBtn!.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      vi.advanceTimersByTime(400);
      holdBtn!.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
      expect(shadow.querySelector(".hc-hold-warn")).not.toBeNull();

      // Holding Space for full 1.5s completes verification
      const holdBtnAgain = shadow.querySelector<HTMLButtonElement>('[data-hc-action="hold"]');
      holdBtnAgain!.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      vi.advanceTimersByTime(1600);
      expect(captcha.isVerified()).toBe(true);

      captcha.destroy();
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("declaratively auto-mounts [data-human-captcha] elements with autoMountCaptchas()", () => {
    const el = document.createElement("div");
    el.setAttribute("data-human-captcha", "");
    el.setAttribute("data-difficulty", "hard");
    el.setAttribute("data-accent", "orange");
    el.setAttribute("data-theme", "dark");
    el.setAttribute("data-fair-mode", "true");
    document.body.appendChild(el);

    const instances = autoMountCaptchas(document);
    expect(instances.length).toBe(1);
    expect(getCaptchaInstance(el)).toBe(instances[0]);

    const shadow = getShadowRoot(el);
    expect(shadow.querySelector(".hc-widget")?.getAttribute("data-theme")).toBe("dark");
    expect(shadow.querySelector(".hc-widget")?.getAttribute("data-accent")).toBe("orange");

    // Calling again is idempotent (does not double-mount)
    expect(autoMountCaptchas(document).length).toBe(0);

    instances[0]!.destroy();
  });

  it("retries Server-Verified Mode with a fresh challenge and issues a server-verified token", async () => {
    const serverSecret = "integration-test-secret-key-2026";
    const originalFetch = globalThis.fetch;
    const challengeIds: string[] = [];

    globalThis.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("/api/captcha/challenge")) {
        expect(init?.cache).toBe("no-store");
        const challenge = await createChallenge({
          secret: serverSecret,
          difficulty: "easy",
          questionIds: ["easy-room-forget"],
          questionCount: 1,
          powDifficulty: 2,
          fairMode: true,
          action: "signup",
          hostname: "localhost",
        });
        challengeIds.push(challenge.challengeId);
        return new Response(JSON.stringify(challenge), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url === "/api/captcha/verify") {
        const body = JSON.parse(String(init?.body)) as ServerVerifySubmission;
        const verified = await verifyChallenge(body, {
          secret: serverSecret,
          minQuestionTimeMs: 0,
          expectedAction: "signup",
          expectedHostname: "localhost",
        });
        return new Response(JSON.stringify(verified), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    try {
      const container = createContainer();
      const captcha = new HumanCaptcha({
        container,
        difficulty: "easy",
        questionCount: 1,
        challengeUrl: "/api/captcha/challenge",
        verifyUrl: "/api/captcha/verify",
        action: "signup",
        showResultScreen: false,
        inputName: "hc-response",
        analysisDurationMs: 0,
      });

      const shadow = getShadowRoot(container);
      const firstAttempt = captcha.verify();

      // Wait for mocked GET /api/captcha/challenge to populate the question UI with obfuscated option IDs
      await vi.waitFor(() => {
        expect(shadow.querySelector("[data-hc-option]")).not.toBeNull();
      });

      const restartBtn = Array.from(
        shadow.querySelectorAll<HTMLButtonElement>("[data-hc-option]"),
      ).find((btn) => btn.textContent?.includes("Restart the operating system."));
      expect(restartBtn).toBeDefined();
      restartBtn?.click();
      shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();
      const firstResult = await firstAttempt;
      expect(firstResult?.verified).toBe(false);
      expect(firstResult?.failureReason).toBe("Verification could not be completed. Please try again.");
      expect(captcha.getToken()).toBeNull();

      const verifyPromise = captcha.verify();
      await vi.waitFor(() => {
        expect(shadow.querySelector("[data-hc-option]")).not.toBeNull();
      });

      const reenterBtn = Array.from(
        shadow.querySelectorAll<HTMLButtonElement>("[data-hc-option]"),
      ).find((btn) => btn.textContent?.includes("Leave and re-enter."));
      expect(reenterBtn).toBeDefined();
      expect(reenterBtn?.dataset["hcOption"]).toMatch(/^op_/);

      reenterBtn?.click();
      shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

      const result = await verifyPromise;
      expect(result?.verified).toBe(true);
      expect(result?.token).toMatch(/^hc_s1\./);
      expect(captcha.isVerified()).toBe(true);
      expect(challengeIds).toHaveLength(2);
      expect(challengeIds[0]).not.toBe(challengeIds[1]);

      const hiddenInput = container.querySelector<HTMLInputElement>('input[name="hc-response"]');
      expect(hiddenInput?.value).toBe(result?.token);

      // Verify issued token directly using server verifyToken()
      const serverCheck = await verifyToken(result!.token!, {
        secret: serverSecret,
        expectedAction: "signup",
        expectedHostname: "localhost",
      });
      expect(serverCheck.valid).toBe(true);
      expect(serverCheck.action).toBe("signup");
      expect(serverCheck.hostname).toBe("localhost");

      captcha.destroy();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it.each(["invalid date", "already expired", "live deadline", "timer with local TTL disabled", "form data after expiry"])(
    "enforces server verification expiry with %s",
    async (expiry) => {
      vi.useFakeTimers();
      const now = Date.now();
      const expiresAt = expiry === "invalid date"
        ? "not-a-valid-date"
        : new Date(now + (expiry === "already expired" ? -1 : 2000)).toISOString();
      const serverSecret = "expiry-fallback-secret-key-2026";
      const originalFetch = globalThis.fetch;

      globalThis.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith("/api/captcha/challenge")) {
          const challenge = await createChallenge({
            secret: serverSecret,
            difficulty: "easy",
            questionIds: ["easy-room-forget"],
            questionCount: 1,
            powDifficulty: 0,
            fairMode: true,
          });
          return new Response(JSON.stringify(challenge), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }

        return new Response(
          JSON.stringify({
            verified: true,
            token: "hc_s1.fake.sig",
            expiresAt,
            humanityScore: 88.5,
            classification: "Certified Human",
            traits: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }) as typeof fetch;

      try {
        const container = createContainer();
        const form = document.createElement("form");
        document.body.append(form);
        form.append(container);
        const onExpire = vi.fn();
        const onComplete = vi.fn();
        const captcha = new HumanCaptcha({
          container,
          challengeUrl: "/api/captcha/challenge",
          verifyUrl: "/api/captcha/verify",
          tokenTtlMs: 4000,
          blockFormSubmit: true,
          showResultScreen: false,
          analysisDurationMs: 0,
          onExpire,
          onComplete,
        });

        const shadow = getShadowRoot(container);
        const pending = captcha.verify();
        await vi.waitFor(() => {
          expect(shadow.querySelector("[data-hc-option]")).not.toBeNull();
        });

        const reenterBtn = Array.from(
          shadow.querySelectorAll<HTMLButtonElement>("[data-hc-option]"),
        ).find((btn) => btn.textContent?.includes("Leave and re-enter."));
        reenterBtn?.click();
        shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

        const res = await pending;
        const input = form.querySelector<HTMLInputElement>('[name="hc-response"]');
        expect(input).not.toBeNull();
        if (expiry === "already expired") {
          expect(res?.verified).toBe(false);
          expect(captcha.isVerified()).toBe(false);
          expect(input?.value).toBe("");
          expect(onComplete).not.toHaveBeenCalled();
          captcha.destroy();
          return;
        }

        expect(res?.verified).toBe(true);
        expect(captcha.isVerified()).toBe(true);
        expect(input?.value).toBe("hc_s1.fake.sig");

        if (expiry === "live deadline" || expiry === "timer with local TTL disabled") {
          captcha.setTokenTtlMs(0);
          expect(captcha.isVerified()).toBe(true);
        }

        if (expiry === "live deadline") {
          // Move the wall clock without firing timers, as can happen in a background tab.
          vi.setSystemTime(now + 2000);
          expect(form.dispatchEvent(new Event("submit", { cancelable: true }))).toBe(false);
          expect(captcha.getResult()).toBeNull();
        } else if (expiry === "form data after expiry") {
          const formData = new FormData();
          formData.append("hc-response", input!.value);
          formData.append("hc-response", "another field with the same name");
          const serialization = Object.assign(new Event("formdata"), { formData });
          form.dispatchEvent(serialization);
          expect(formData.get("hc-response")).toBe("hc_s1.fake.sig");
          vi.setSystemTime(now + 2000);
          form.dispatchEvent(serialization);
          expect(formData.getAll("hc-response")).toEqual(["", "another field with the same name"]);
        } else if (expiry === "timer with local TTL disabled") {
          vi.advanceTimersByTime(2000);
          expect(input?.value).toBe("");
        } else {
          vi.advanceTimersByTime(4000);
        }
        expect(captcha.isVerified()).toBe(false);
        expect(captcha.getToken()).toBeNull();
        expect(input?.value).toBe("");
        expect(onExpire).toHaveBeenCalledTimes(1);

        captcha.destroy();
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
  );

  it("runs Impossible Mode with 2 questions + AI agent bait + Gaslight Moving Box (DevTools script-kiddie roast)", () => {
    // 1. AI Agent bait button exists on ALL difficulties (including easy) and roasts immediately
    for (const diff of ["easy", "impossible"] as const) {
      const container = createContainer();
      const onFailure = vi.fn();
      const captcha = new HumanCaptcha({
        container,
        difficulty: diff,
        fairMode: true,
        analysisDurationMs: 0,
        onFailure,
      });

      const shadow = getShadowRoot(container);
      captcha.start();
      expect(shadow.textContent).toContain("Don't Lie");
      if (diff === "impossible") {
        expect(shadow.textContent).toContain("Question 1 of 2");
      }

      const baitBtn = shadow.querySelector<HTMLButtonElement>('[data-hc-action="ai-agent-bait"]');
      expect(baitBtn).not.toBeNull();
      baitBtn!.click();

      expect(captcha.isVerified()).toBe(false);
      expect(captcha.getResult()?.difficulty).toBe(diff);
      expect(captcha.getResult()?.classification).toBe("Caught in 4K 📸😂👉");
      expect(captcha.getResult()?.failureReason).toBe(
        "You fell for the oldest trick in the book 😂👉🤣👉😂👉",
      );
      expect(captcha.getResult()?.failureReason).not.toContain("Reload the page");
      expect(onFailure).toHaveBeenCalledTimes(1);

      // No retry button at all - only Close/Exit (must reload page)
      expect(shadow.querySelector('[data-hc-action="retry"]')).toBeNull();
      expect(shadow.textContent).not.toContain("Reload Page to Retry");
      const lockedActionButtons = shadow.querySelectorAll(".hc-actions button");
      expect(lockedActionButtons.length).toBe(1);
      expect(lockedActionButtons[0]?.getAttribute("data-hc-action")).toBe("close");

      // Closing leaves the anchor locked and disabled; start() refuses to reopen
      shadow.querySelector<HTMLButtonElement>('[data-hc-action="close"]')?.click();
      const trigger = shadow.querySelector<HTMLButtonElement>('[data-hc-action="start"]');
      expect(trigger?.disabled).toBe(true);
      expect(shadow.textContent).toContain("Reload page to try again");
      captcha.start();
      expect(shadow.querySelector('[data-hc-backdrop="true"]')).toBeNull();

      captcha.destroy();
    }

    // 2. Gaslight Moving Box: dodges on hover, non-focusable, Enter blocked, DevTools click triggers script-kiddie roast
    {
      const container = createContainer();
      const captcha = new HumanCaptcha({
        container,
        difficulty: "impossible",
        analysisDurationMs: 0,
        antiBot: false,
      });

      const shadow = getShadowRoot(container);
      captcha.startImpossibleFinale("gaslight-box");

      const gaslightBtn = shadow.querySelector<HTMLButtonElement>('[data-hc-gaslight-btn="true"]');
      expect(gaslightBtn).not.toBeNull();
      expect(gaslightBtn!.tabIndex).toBe(-1);

      const initialLeft = gaslightBtn!.style.left;
      gaslightBtn!.dispatchEvent(new Event("pointerenter", { bubbles: true }));
      const afterHoverLeft = gaslightBtn!.style.left;
      expect(afterHoverLeft).not.toBe(initialLeft);
      expect(gaslightBtn!.textContent).toBe("Missed me");

      // Mobile touch tap dodges on pointerdown and prevents the click
      const touchDown = new Event("pointerdown", { bubbles: true, cancelable: true });
      Object.defineProperty(touchDown, "pointerType", { value: "touch" });
      Object.defineProperty(touchDown, "clientX", { value: 120 });
      Object.defineProperty(touchDown, "clientY", { value: 70 });
      gaslightBtn!.dispatchEvent(touchDown);
      expect(touchDown.defaultPrevented).toBe(true);
      expect(gaslightBtn!.style.left).not.toBe(afterHoverLeft);

      // Enter key must NOT trigger the gaslight button
      const enterEvent = new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(enterEvent);
      expect(enterEvent.defaultPrevented).toBe(true);
      expect(captcha.getResult()).toBeNull();

      // Synthetic / DevTools click roasts the user as a Certified Script Kiddie
      gaslightBtn!.click();
      expect(captcha.isVerified()).toBe(false);
      expect(captcha.getResult()?.classification).toBe("Certified Script Kiddie");
      expect(captcha.getResult()?.failureReason).toMatch(/script kiddie/i);

      captcha.destroy();
    }

    // 3. Declarative data-difficulty="impossible" auto-mounts cleanly
    const autoEl = document.createElement("div");
    autoEl.setAttribute("data-human-captcha", "");
    autoEl.setAttribute("data-difficulty", "impossible");
    autoEl.setAttribute("data-analysis-duration", "0");
    document.body.appendChild(autoEl);

    const [mounted] = autoMountCaptchas(document);
    expect(mounted).toBeDefined();
    mounted!.start();
    const autoShadow = getShadowRoot(autoEl);
    expect(autoShadow.textContent).toContain("Don't Lie");
    expect(autoShadow.querySelector('[data-hc-action="ai-agent-bait"]')).not.toBeNull();
    mounted!.destroy();
  });

  it("tests all remaining Impossible Mode interactive challenges (Do Not Click, 3-try Stopwatch, Circle, Credit Card, Infinite Terms, Audio, Slider, Hold, Inner Peace Grid)", () => {
    vi.useFakeTimers();

    const container = createContainer();
    const cancelEvents: Event[] = [];
    container.addEventListener("humancaptcha:cancel", (event) => cancelEvents.push(event));

    const captcha = new HumanCaptcha({
      container,
      mode: "inline",
      difficulty: "impossible",
      analysisDurationMs: 0,
      antiBot: false,
    });
    const shadow = getShadowRoot(container);

    // 1. Do Not Click: clicking fails immediately; waiting 5.0s fails as idle bot
    captcha.startImpossibleFinale("do-not-click");
    vi.advanceTimersByTime(1200);
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="do-not-click-btn"]')?.click();
    expect(captcha.getResult()?.classification).toBe("Impulsive Human");

    shadow.querySelector<HTMLButtonElement>('[data-hc-action="retry"]')?.click();
    vi.advanceTimersByTime(5100);
    expect(captcha.getResult()?.classification).toBe("Idle Automation Script");

    // 2. Stopwatch (3 tries): misses 1 & 2 allow retry, miss 3 fails; exact 1.000s fails as macro
    captcha.startImpossibleFinale("stopwatch");
    const toggleSw = () =>
      shadow.querySelector<HTMLButtonElement>('[data-hc-action="stopwatch-toggle"]')?.click();
    toggleSw();
    vi.advanceTimersByTime(850);
    toggleSw();
    expect(captcha.getResult()?.classification).not.toBe("Sluggish Reflexes");
    expect(shadow.textContent).toContain("2 tries left");

    toggleSw();
    vi.advanceTimersByTime(1120);
    toggleSw();
    expect(shadow.textContent).toContain("1 try left");

    toggleSw();
    vi.advanceTimersByTime(910);
    toggleSw();
    expect(captcha.getResult()?.classification).toBe("Sluggish Reflexes");

    captcha.startImpossibleFinale("stopwatch");
    toggleSw();
    vi.advanceTimersByTime(1000);
    toggleSw();
    expect(captcha.getResult()?.classification).toBe("Blatant Macro Script");

    // 3. Draw a Perfect Circle + circularity helper
    const neatCircle = Array.from({ length: 36 }, (_, i) => {
      const a = (i / 36) * Math.PI * 2;
      return { x: 160 + Math.cos(a) * 60, y: 86 + Math.sin(a) * 60 };
    });
    expect(computeCircularity(neatCircle)).toBeGreaterThan(90);
    expect(computeCircularity([{ x: 10, y: 10 }])).toBe(0);

    captcha.startImpossibleFinale("perfect-circle");
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="circle-submit"]')?.click();
    expect(captcha.getResult()?.classification).toBe("Modern Art Enthusiast");

    // 4. Credit Card Distorted Text CAPTCHA (never keeps or echoes typed input)
    captcha.startImpossibleFinale("credit-card-text");
    expect(shadow.textContent).toContain("CREDIT CARD + CVV");
    expect(shadow.textContent).not.toMatch(/parody/i);
    const cardInput = shadow.querySelector<HTMLInputElement>('[data-hc-card-input="true"]');
    expect(cardInput).not.toBeNull();
    cardInput!.value = "4111-2222-3333-4444";
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="card-submit"]')?.click();
    expect(cardInput!.value).toBe("");
    expect(captcha.getResult()?.classification).toBe("Extremely Gullible Human");
    expect(JSON.stringify(captcha.getResult())).not.toContain("4111");

    // 5. Infinite Terms Scroll
    captcha.startImpossibleFinale("infinite-terms");
    const termsBox = shadow.querySelector<HTMLDivElement>('[data-hc-terms-box="true"]');
    expect(termsBox?.querySelectorAll(".hc-terms-clause").length).toBe(12);
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="terms-accept"]')?.click();
    expect(captcha.getResult()?.classification).toBe("Non-Compliant Skimmer");

    // 6. 440Hz Audio CAPTCHA
    captcha.startImpossibleFinale("audio-captcha");
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="audio-play"]')?.click();
    expect(shadow.textContent).toContain("440Hz dial tone");
    const audioInput = shadow.querySelector<HTMLInputElement>('[data-hc-audio-input="true"]');
    audioInput!.value = "123456";
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="audio-submit"]')?.click();
    expect(captcha.getResult()?.classification).toBe("Auditory Hallucinator");

    // 7. Precision Slider
    captcha.startImpossibleFinale("precision-slider");
    const slider = shadow.querySelector<HTMLInputElement>('[data-hc-slider="true"]');
    slider!.value = "63.5";
    slider!.dispatchEvent(new Event("input", { bubbles: true }));
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="slider-confirm"]')?.click();
    expect(captcha.getResult()?.classification).toBe("Uncalibrated Organism");

    // 8. Rigged Hold Trap (full 2.0s hold fails as robotic arm)
    captcha.startImpossibleFinale("rigged-hold");
    const holdBtn = shadow.querySelector<HTMLButtonElement>('[data-hc-action="hold"]');
    holdBtn!.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    vi.advanceTimersByTime(2100);
    expect(captcha.getResult()?.classification).toBe("Precision Robotic Arm");

    // 9. 3x3 Inner Peace Grid (focus preserved on tile toggle + retry replay + cancel event)
    captcha.startImpossibleFinale("impossible-grid");
    expect(shadow.textContent).toContain("inner peace");
    const tile4 = shadow.querySelector<HTMLButtonElement>('[data-hc-grid-tile="4"]');
    tile4!.focus();
    tile4!.click();
    const tile4After = shadow.querySelector<HTMLButtonElement>('[data-hc-grid-tile="4"]');
    expect(tile4After?.getAttribute("aria-checked")).toBe("true");
    expect(shadow.activeElement).toBe(tile4After);

    shadow.querySelector<HTMLButtonElement>('[data-hc-action="grid-submit"]')?.click();
    expect(captcha.getResult()?.classification).toBe("Visually Compromised");
    expect(captcha.getResult()?.failureReason).toContain("Tile 10 of 9");

    // Retry replays pinned preview finale; Cancel emits humancaptcha:cancel
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="retry"]')?.click();
    expect(shadow.textContent).toContain("inner peace");
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="cancel"]')?.click();
    expect(cancelEvents.length).toBe(1);

    captcha.destroy();
  });

  it("supports toggling aiAgentBait via constructor, setAiAgentBait(), and data-ai-agent-bait", () => {
    const container = createContainer();
    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      aiAgentBait: false,
      analysisDurationMs: 0,
    });
    const shadow = getShadowRoot(container);

    captcha.start();
    expect(shadow.querySelector('[data-hc-action="ai-agent-bait"]')).toBeNull();

    captcha.setAiAgentBait(true);
    expect(shadow.querySelector('[data-hc-action="ai-agent-bait"]')).not.toBeNull();

    captcha.setAiAgentBait(false);
    expect(shadow.querySelector('[data-hc-action="ai-agent-bait"]')).toBeNull();
    captcha.destroy();

    // Declarative data-ai-agent-bait="false"
    const autoEl = document.createElement("div");
    autoEl.setAttribute("data-human-captcha", "");
    autoEl.setAttribute("data-ai-agent-bait", "false");
    document.body.appendChild(autoEl);

    const [mounted] = autoMountCaptchas(document);
    expect(mounted).toBeDefined();
    mounted!.start();
    const autoShadow = getShadowRoot(autoEl);
    expect(autoShadow.querySelector('[data-hc-action="ai-agent-bait"]')).toBeNull();
    mounted!.destroy();
  });

  it("generates an XML-safe Certificate of Humanity SVG and downloads it on verified results", () => {
    vi.useFakeTimers();

    // 1. Direct generateCertificateSvg() escapes XML and excludes secrets/tokens
    const mockResult: HumanCaptchaResult = {
      verified: true,
      humanityScore: 93.4,
      classification: "Certified <script>Human</script> & Friend",
      traits: ["Says 'you too' <always>", "Prefers coffee"],
      difficulty: "hard",
      verificationMethod: "questionnaire",
      verdict: "Certified <script>Human</script> & Friend",
      disclaimer: "Non-scientific verification",
      attempts: 2,
      verifiedAt: "2026-12-16T03:00:00.000Z",
      token: "hc_s1.SUPER_SECRET_TOKEN.SIGNATURE",
    };

    const svg = generateCertificateSvg(mockResult, "green");
    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg).toContain("#047857");
    expect(svg).toContain("93.4% HUMAN");
    expect(svg).toContain("HARD DIFFICULTY · ATTEMPT #2 · 2026-12-16");
    expect(svg).toContain("Certified &lt;script&gt;Human&lt;/script&gt; &amp; Friend");
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("Department of Humanity · Official Record");
    expect(svg).not.toMatch(/kapsalakos/i);
    expect(svg).not.toContain("SUPER_SECRET_TOKEN");

    // 2. End-to-end widget verified result renders download button and triggers SVG download
    const container = createContainer();
    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      fairMode: true,
      antiBot: false,
      analysisDurationMs: 0,
      showResultScreen: true,
    });

    // Unverified instance refuses certificate download
    expect(captcha.downloadCertificate()).toBe(false);

    const shadow = getShadowRoot(container);
    captcha.start();

    shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

    expect(captcha.isVerified()).toBe(true);
    const downloadBtn = shadow.querySelector<HTMLButtonElement>(
      '[data-hc-action="download-certificate"]',
    );
    expect(downloadBtn).not.toBeNull();

    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    const createUrlSpy = vi.fn(() => "blob:human-captcha-test-cert");
    const revokeUrlSpy = vi.fn();
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    URL.createObjectURL = createUrlSpy;
    URL.revokeObjectURL = revokeUrlSpy;

    try {
      downloadBtn!.click();
      expect(createUrlSpy).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(captcha.downloadCertificate()).toBe(true);
      expect(createUrlSpy).toHaveBeenCalledTimes(2);

      vi.advanceTimersByTime(1000);
      expect(revokeUrlSpy).toHaveBeenCalledWith("blob:human-captcha-test-cert");
    } finally {
      clickSpy.mockRestore();
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
      captcha.destroy();
    }
  });

  it("preserves aiAgentLocked on inline Escape, keeps mobile status hints visible, standardizes hold badge, and omits empty traits", async () => {
    // 1. Inline-mode Escape does not unlock aiAgentLocked and startImpossibleFinale stays blocked
    const inlineContainer = createContainer("inline-lock");
    const inlineCaptcha = new HumanCaptcha({
      container: inlineContainer,
      mode: "inline",
      difficulty: "easy",
      analysisDurationMs: 0,
    });
    const inlineShadow = getShadowRoot(inlineContainer);

    inlineCaptcha.start();
    inlineShadow.querySelector<HTMLButtonElement>('[data-hc-action="ai-agent-bait"]')?.click();
    expect(inlineCaptcha.getResult()?.classification).toBe("Caught in 4K 📸😂👉");

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    const lockedTrigger = inlineShadow.querySelector<HTMLButtonElement>('[data-hc-action="start"]');
    expect(lockedTrigger?.disabled).toBe(true);
    expect(inlineShadow.textContent).toContain("Reload page to try again");

    inlineCaptcha.startImpossibleFinale("gaslight-box");
    expect(inlineShadow.querySelector('[data-hc-gaslight-btn="true"]')).toBeNull();
    inlineCaptcha.destroy();

    // 2. Non-rigged mechanical hold step displays "Don't Lie" badge (not "Patience Check")
    const holdContainer = createContainer("hold-badge");
    const holdCaptcha = new HumanCaptcha({
      container: holdContainer,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      mechanicalCheck: true,
      analysisDurationMs: 0,
    });
    const holdShadow = getShadowRoot(holdContainer);
    holdCaptcha.start();
    holdShadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
    holdShadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();
    expect(holdShadow.querySelector(".hc-badge")?.textContent).toBe("Don't Lie");
    holdCaptcha.destroy();

    // 3. Credit card privacy notice uses .hc-status-hint (stays visible on <= 440px mobile)
    const cardContainer = createContainer("card-hint");
    const cardCaptcha = new HumanCaptcha({
      container: cardContainer,
      mode: "inline",
      difficulty: "impossible",
      analysisDurationMs: 0,
    });
    const cardShadow = getShadowRoot(cardContainer);
    cardCaptcha.startImpossibleFinale("credit-card-text");
    const statusHint = cardShadow.querySelector(".hc-status-hint");
    expect(statusHint?.textContent).toContain("Nothing typed here is ever stored");
    cardCaptcha.destroy();

    // 4. Empty traits array (e.g., server failure) omits Detected characteristics heading & list
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network offline")) as typeof fetch;
    try {
      const errContainer = createContainer("server-empty-traits");
      const errCaptcha = new HumanCaptcha({
        container: errContainer,
        challengeUrl: "/api/captcha/challenge",
        verifyUrl: "/api/captcha/verify",
        showResultScreen: true,
        showTraits: true,
        analysisDurationMs: 0,
      });
      const errShadow = getShadowRoot(errContainer);
      const pending = errCaptcha.verify();
      const res = await pending;
      expect(res?.verified).toBe(false);
      expect(res?.traits).toEqual([]);
      expect(errShadow.querySelector(".hc-traits")).toBeNull();
      expect(errShadow.textContent).not.toContain("Detected characteristics");
      errCaptcha.destroy();
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("supports buttonStyle, size, custom label, radius, backdropBlur, live setters, and Shadow DOM parts", () => {
    const container = createContainer("styling-options");
    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionCount: 1,
      buttonStyle: "button",
      size: "compact",
      label: "Verify you're human",
      radius: "pill",
      backdropBlur: false,
      analysisDurationMs: 0,
    });

    const shadow = getShadowRoot(container);
    const widget = shadow.querySelector<HTMLElement>(".hc-widget");
    expect(widget?.getAttribute("part")).toBe("widget");
    expect(widget?.dataset["buttonStyle"]).toBe("button");
    expect(widget?.dataset["size"]).toBe("compact");
    expect(widget?.dataset["radius"]).toBe("pill");
    expect(widget?.dataset["backdropBlur"]).toBe("false");

    const anchor = shadow.querySelector<HTMLElement>(".hc-anchor");
    expect(anchor?.getAttribute("part")).toBe("anchor");
    expect(anchor?.classList.contains("hc-anchor--button")).toBe(true);
    expect(anchor?.classList.contains("hc-anchor--compact")).toBe(true);

    const trigger = shadow.querySelector<HTMLButtonElement>('[data-hc-action="start"]');
    expect(trigger?.getAttribute("part")).toBe("trigger button primary-button");
    expect(trigger?.textContent).toContain("Verify you're human");
    expect(trigger?.getAttribute("aria-label")).toBe("Verify you're human - start verification");

    // Clean branding only in buttonStyle: "button" (no Privacy & Terms links)
    expect(shadow.querySelector('[data-hc-action="privacy"]')).toBeNull();
    expect(shadow.querySelector('[data-hc-action="terms"]')).toBeNull();

    // Open modal and check modal parts
    captcha.start();
    expect(shadow.querySelector('[part="backdrop"]')).not.toBeNull();
    expect(shadow.querySelector('[part="modal"]')).not.toBeNull();
    expect(shadow.querySelector('[part="header"]')).not.toBeNull();
    expect(shadow.querySelector('[part="body"]')).not.toBeNull();
    expect(shadow.querySelector('[part="footer"]')).not.toBeNull();
    expect(shadow.querySelector('[part="option"]')).not.toBeNull();
    expect(shadow.querySelector('[part="button primary-button"]')).not.toBeNull();
    expect(shadow.querySelector('[part="button secondary-button"]')).not.toBeNull();

    // Test live setters
    captcha.setButtonStyle("checkbox");
    captcha.setSize("normal");
    captcha.setRadius("sharp");
    captcha.setBackdropBlur(true);
    captcha.setLabel("   "); // whitespace falls back to default "I am human"

    expect(widget?.dataset["buttonStyle"]).toBe("checkbox");
    expect(widget?.dataset["size"]).toBe("normal");
    expect(widget?.dataset["radius"]).toBe("sharp");
    expect(widget?.dataset["backdropBlur"]).toBe("true");

    captcha.reset();
    expect(shadow.querySelector(".hc-trigger-label")?.textContent).toBe("I am human");
    expect(shadow.querySelector('[data-hc-action="start"]')?.getAttribute("part")).toBe("trigger");

    captcha.setLabel("Prove Humanity");
    expect(shadow.querySelector(".hc-trigger-label")?.textContent).toBe("Prove Humanity");

    captcha.destroy();
  });

  it("autoMountCaptchas parses declarative styling data-* attributes", () => {
    const host = document.createElement("div");
    host.setAttribute("data-human-captcha", "");
    host.setAttribute("data-button-style", "button");
    host.setAttribute("data-size", "compact");
    host.setAttribute("data-label", "Not a Bot");
    host.setAttribute("data-radius", "sharp");
    host.setAttribute("data-backdrop-blur", "false");
    document.body.appendChild(host);

    const mounted = autoMountCaptchas(document);
    expect(mounted.length).toBe(1);

    const shadow = getShadowRoot(host);
    const widget = shadow.querySelector<HTMLElement>(".hc-widget");
    expect(widget?.dataset["buttonStyle"]).toBe("button");
    expect(widget?.dataset["size"]).toBe("compact");
    expect(widget?.dataset["radius"]).toBe("sharp");
    expect(widget?.dataset["backdropBlur"]).toBe("false");
    expect(shadow.querySelector(".hc-trigger-label")?.textContent).toBe("Not a Bot");

    mounted[0]?.destroy();
  });

  it("hides detected characteristics by default, toggles them via showTraits/setShowTraits, keeps them in SVG, and labels modal finish button Continue", () => {
    const container = createContainer("traits-default");
    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      fairMode: true,
      antiBot: false,
      analysisDurationMs: 0,
      showResultScreen: true,
    });
    const shadow = getShadowRoot(container);

    captcha.start();
    shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

    const result = captcha.getResult();
    expect(result?.verified).toBe(true);
    expect((result?.traits.length ?? 0) > 0).toBe(true);

    // Hidden by default on the result card
    expect(shadow.querySelector(".hc-traits")).toBeNull();
    expect(shadow.textContent).not.toContain("Detected characteristics");

    // Primary finish button is labeled "Continue" (not "Done")
    const continueBtn = shadow.querySelector<HTMLButtonElement>('.hc-actions [data-hc-action="close"]');
    expect(continueBtn?.textContent).toBe("Continue");

    // Always included in the SVG certificate even when showTraits is false
    const svg = generateCertificateSvg(result!);
    expect(svg).toContain(result!.traits[0]!);

    // Live toggle reveals and hides traits
    captcha.setShowTraits(true);
    expect(shadow.querySelector(".hc-traits")).not.toBeNull();
    expect(shadow.textContent).toContain("Detected characteristics");
    expect(shadow.querySelectorAll(".hc-traits li").length).toBe(result!.traits.length);

    captcha.setShowTraits(false);
    expect(shadow.querySelector(".hc-traits")).toBeNull();
    captcha.destroy();

    // Declarative data-show-traits="true"
    const host = document.createElement("div");
    host.setAttribute("data-human-captcha", "");
    host.setAttribute("data-difficulty", "easy");
    host.setAttribute("data-question-count", "1");
    host.setAttribute("data-fair-mode", "true");
    host.setAttribute("data-show-traits", "true");
    host.setAttribute("data-analysis-duration", "0");
    document.body.appendChild(host);

    const [mounted] = autoMountCaptchas(document);
    expect(mounted).toBeDefined();
    mounted!.start();
    const autoShadow = getShadowRoot(host);
    autoShadow.querySelector<HTMLButtonElement>("[data-hc-option]")?.click();
    autoShadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();
    expect(autoShadow.querySelector(".hc-traits")).not.toBeNull();
    mounted!.destroy();
  });

  it("fails closed on half-configured server URLs and prevents double-mounting", () => {
    const halfContainer = createContainer("half-server");
    expect(
      () => new HumanCaptcha({ container: halfContainer, verifyUrl: "/api/captcha/verify" }),
    ).toThrow(/challengeUrl and verifyUrl/i);
    expect(
      () => new HumanCaptcha({ container: halfContainer, challengeUrl: "/api/captcha/challenge" }),
    ).toThrow(/challengeUrl and verifyUrl/i);

    const sharedEl = createContainer("double-mount");
    sharedEl.classList.add("human-captcha");
    const first = new HumanCaptcha({ container: sharedEl, tabIndex: 4, cspNonce: "nonce-xyz" });
    expect(() => new HumanCaptcha({ container: sharedEl })).toThrow(/already has a mounted/i);
    expect(autoMountCaptchas(document)).toHaveLength(0);
    const firstShadow = getShadowRoot(sharedEl);
    expect(firstShadow.querySelector<HTMLButtonElement>('[data-hc-action="start"]')?.tabIndex).toBe(4);
    expect(firstShadow.querySelector("style")?.getAttribute("nonce")).toBe("nonce-xyz");
    first.destroy();
  });

  it("fires onError + humancaptcha:error on server transport errors without triggering anti-bot cooldown", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi
      .fn()
      .mockImplementation(async () => new Response("Bad Gateway", { status: 502 })) as typeof fetch;
    try {
      const errEl = createContainer("transport-err");
      const onError = vi.fn();
      const onFailure = vi.fn();
      const errorEvents: unknown[] = [];
      errEl.addEventListener("humancaptcha:error", (e) =>
        errorEvents.push((e as CustomEvent).detail),
      );

      const errCap = new HumanCaptcha({
        container: errEl,
        challengeUrl: "/api/captcha/challenge",
        verifyUrl: "/api/captcha/verify",
        showResultScreen: false,
        antiBot: { maxFailuresBeforeCooldown: 2, cooldownMs: 10_000 },
        onError,
        onFailure,
      });

      for (let i = 0; i < 3; i += 1) {
        const res = await errCap.verify();
        expect(res?.verified).toBe(false);
      }

      expect(onError).toHaveBeenCalledTimes(3);
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ stage: "challenge", status: 502 }),
      );
      expect(errorEvents).toHaveLength(3);
      expect(onFailure).not.toHaveBeenCalled();
      const errShadow = getShadowRoot(errEl);
      expect(errShadow.querySelector<HTMLButtonElement>('[data-hc-action="start"]')?.disabled).toBe(
        false,
      );
      expect(errShadow.textContent).toContain("Connection error");
      errCap.destroy();
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("blocks double-submit races when showLoadingScreen is false in Server-Verified Mode", async () => {
    const origFetch = globalThis.fetch;
    const serverSecret = "double-submit-race-secret-key-2026";
    let verifyPostCount = 0;
    let releaseVerify!: () => void;
    const verifyGate = new Promise<void>((resolve) => {
      releaseVerify = resolve;
    });

    globalThis.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("/api/captcha/challenge")) {
        expect(url).not.toContain("difficulty=");
        expect(url).not.toContain("questionCount=");
        const chal = await createChallenge({
          secret: serverSecret,
          difficulty: "easy",
          questionIds: ["easy-room-forget"],
          questionCount: 1,
          powDifficulty: 0,
          fairMode: true,
        });
        return new Response(JSON.stringify(chal), { status: 200 });
      }
      verifyPostCount += 1;
      await verifyGate;
      const body = JSON.parse(String(init?.body)) as ServerVerifySubmission;
      const verified = await verifyChallenge(body, {
        secret: serverSecret,
        minQuestionTimeMs: 0,
      });
      return new Response(JSON.stringify(verified), { status: 200 });
    }) as typeof fetch;

    try {
      const raceEl = createContainer("race-guard");
      const raceCap = new HumanCaptcha({
        container: raceEl,
        challengeUrl: "/api/captcha/challenge",
        verifyUrl: "/api/captcha/verify",
        showLoadingScreen: false,
        showResultScreen: false,
        analysisDurationMs: 1000,
      });
      const raceShadow = getShadowRoot(raceEl);
      const pendingVerify = raceCap.verify();

      await vi.waitFor(() => {
        expect(raceShadow.querySelector("[data-hc-option]")).not.toBeNull();
      });

      const reenterOpt = Array.from(
        raceShadow.querySelectorAll<HTMLButtonElement>("[data-hc-option]"),
      ).find((b) => b.textContent?.includes("Leave and re-enter."));
      reenterOpt?.click();

      const submitBtn = raceShadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')!;
      submitBtn.click();

      const submitBtnDuring = raceShadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')!;
      expect(submitBtnDuring.disabled).toBe(true);
      expect(submitBtnDuring.textContent).toBe("Verifying...");
      submitBtnDuring.click();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

      releaseVerify();
      const raceRes = await pendingVerify;
      expect(verifyPostCount).toBe(1);
      expect(raceRes?.verified).toBe(true);
      raceCap.destroy();
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("supports customQuestions, scoped inline keyboard handling, and declarative reCAPTCHA callback aliases", async () => {
    const inlineEl = createContainer("inline-scope");
    const inlineCap = new HumanCaptcha({
      container: inlineEl,
      mode: "inline",
      customQuestions: [
        {
          id: "custom-q1",
          category: "Custom",
          difficulty: "easy",
          prompt: "Pick your favorite debugging tool.",
          options: [
            { id: "log", label: "console.log('here 12')", scoreDelta: 15 },
            { id: "pray", label: "Close eyes and deploy", scoreDelta: 12 },
          ],
        },
      ],
      questionCount: 1,
      fairMode: true,
      antiBot: false,
      analysisDurationMs: 0,
    });
    inlineCap.start();
    const inlineShadow = getShadowRoot(inlineEl);
    expect(inlineShadow.textContent).toContain("Pick your favorite debugging tool.");

    const editor = document.createElement("div");
    editor.setAttribute("contenteditable", "true");
    document.body.appendChild(editor);
    editor.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
    expect(inlineShadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.disabled).toBe(
      true,
    );

    const scrollArrow = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(scrollArrow);
    expect(scrollArrow.defaultPrevented).toBe(false);

    const hostBtn = document.createElement("button");
    document.body.appendChild(hostBtn);
    hostBtn.focus();
    hostBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(inlineShadow.textContent).toContain("Pick your favorite debugging tool.");

    inlineCap.destroy();

    const origFetch = globalThis.fetch;
    const win = window as unknown as Record<string, unknown>;
    const onExpGlobal = vi.fn();
    const onErrGlobal = vi.fn();
    win["__hcTestExpiredCb"] = onExpGlobal;
    win["__hcTestErrorCb"] = onErrGlobal;

    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Offline")) as typeof fetch;
    try {
      const declEl = document.createElement("div");
      declEl.setAttribute("data-human-captcha", "");
      declEl.setAttribute("data-challenge-url", "/api/c");
      declEl.setAttribute("data-verify-url", "/api/v");
      declEl.setAttribute("data-expired-callback", "__hcTestExpiredCb");
      declEl.setAttribute("data-error-callback", "__hcTestErrorCb");
      declEl.setAttribute("data-tabindex", "7");
      declEl.setAttribute("data-csp-nonce", "csp-123");
      document.body.appendChild(declEl);

      const [declCap] = autoMountCaptchas(document);
      expect(declCap).toBeDefined();
      const declShadow = getShadowRoot(declEl);
      expect(
        declShadow.querySelector<HTMLButtonElement>('[data-hc-action="start"]')?.tabIndex,
      ).toBe(7);
      expect(declShadow.querySelector("style")?.getAttribute("nonce")).toBe("csp-123");

      await declCap!.verify();
      expect(onErrGlobal).toHaveBeenCalledWith(expect.objectContaining({ stage: "challenge" }));
      declCap!.destroy();
    } finally {
      globalThis.fetch = origFetch;
      delete win["__hcTestExpiredCb"];
      delete win["__hcTestErrorCb"];
    }
  });

  it("aborts stalled server requests after networkTimeoutMs and prioritizes open modal over background inline widget", async () => {
    vi.useFakeTimers();
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockImplementation(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new Error("Aborted"));
          });
        }),
    ) as typeof fetch;

    try {
      const timeoutEl = createContainer("timeout-test");
      const onError = vi.fn();
      const timeoutCap = new HumanCaptcha({
        container: timeoutEl,
        challengeUrl: "/api/c",
        verifyUrl: "/api/v",
        networkTimeoutMs: 2500,
        showResultScreen: false,
        onError,
      });

      const pending = timeoutCap.verify();
      vi.advanceTimersByTime(2600);
      const res = await pending;
      expect(res?.verified).toBe(false);
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          stage: "challenge",
          message: expect.stringMatching(/timed out/i),
        }),
      );
      timeoutCap.destroy();
    } finally {
      globalThis.fetch = origFetch;
      vi.useRealTimers();
    }

    // Open modal takes keyboard precedence over active inline widget on the same page
    const bgInlineEl = createContainer("bg-inline");
    const fgModalEl = createContainer("fg-modal");
    const bgInline = new HumanCaptcha({
      container: bgInlineEl,
      mode: "inline",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      antiBot: false,
      analysisDurationMs: 0,
    });
    const fgModal = new HumanCaptcha({
      container: fgModalEl,
      mode: "modal",
      questionIds: ["easy-alarms"],
      questionCount: 1,
      antiBot: false,
      analysisDurationMs: 0,
    });

    bgInline.start();
    fgModal.start();

    const bgShadow = getShadowRoot(bgInlineEl);
    const fgShadow = getShadowRoot(fgModalEl);

    // Pressing "1" selects option 1 on the foreground modal, leaving background inline untouched
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
    expect(fgShadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.disabled).toBe(
      false,
    );
    expect(bgShadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.disabled).toBe(
      true,
    );

    // Pressing Escape closes the foreground modal without resetting the background inline widget
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(fgShadow.querySelector('[data-hc-backdrop="true"]')).toBeNull();
    expect(bgShadow.querySelector(".hc-card--inline")).not.toBeNull();

    fgModal.destroy();
    bgInline.destroy();
  });

  it("supports buttonStyle: 'invisible' with zero anchor box and automatic form interception & re-submit on pass", async () => {
    const form = document.createElement("form");
    const container = document.createElement("div");
    form.appendChild(container);
    document.body.appendChild(form);

    let verifiedSubmissions = 0;
    let submittedToken: FormDataEntryValue | null = null;
    form.addEventListener("submit", (event) => {
      if (event.defaultPrevented) {
        return;
      }
      event.preventDefault();
      verifiedSubmissions += 1;
      submittedToken = new FormData(form).get("hc-response");
    });

    const captcha = new HumanCaptcha({
      container,
      difficulty: "easy",
      questionIds: ["easy-room-forget"],
      questionCount: 1,
      buttonStyle: "invisible",
      fairMode: true,
      showResultScreen: false,
      blockFormSubmit: true,
      antiBot: false,
      analysisDurationMs: 0,
    });

    const shadow = getShadowRoot(container);
    // No anchor box rendered while idle
    expect(shadow.querySelector(".hc-anchor")).toBeNull();
    expect(shadow.querySelector('[data-hc-backdrop="true"]')).toBeNull();

    // Submitting parent form intercepts submit and automatically opens the verification modal
    const initialSubmit = new Event("submit", { bubbles: true, cancelable: true });
    form.dispatchEvent(initialSubmit);
    expect(initialSubmit.defaultPrevented).toBe(true);
    expect(verifiedSubmissions).toBe(0);
    expect(shadow.querySelector('[data-hc-backdrop="true"]')).not.toBeNull();
    expect(shadow.querySelector(".hc-anchor")).toBeNull();

    // Completing verification automatically re-submits the form with the hc-response token
    shadow.querySelector<HTMLButtonElement>('[data-hc-option="reenter"]')?.click();
    shadow.querySelector<HTMLButtonElement>('[data-hc-action="next"]')?.click();

    await vi.waitFor(() => {
      expect(verifiedSubmissions).toBe(1);
    });
    expect(captcha.isVerified()).toBe(true);
    expect(submittedToken).toBe(captcha.getToken());
    expect(shadow.querySelector(".hc-anchor")).toBeNull();

    captcha.destroy();

    // Declarative data-button-style="invisible" auto-mounts cleanly with zero visible anchor
    const declHost = document.createElement("div");
    declHost.setAttribute("data-human-captcha", "");
    declHost.setAttribute("data-button-style", "invisible");
    document.body.appendChild(declHost);

    const [declInstance] = autoMountCaptchas(document);
    expect(declInstance).toBeDefined();
    expect(getShadowRoot(declHost).querySelector(".hc-anchor")).toBeNull();
    declInstance!.destroy();
  });
});
