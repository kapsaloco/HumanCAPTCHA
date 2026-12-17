import type {
  AccentColor,
  ButtonStyle,
  Difficulty,
  DisplayMode,
  HumanCaptchaError,
  HumanCaptchaOptions,
  HumanCaptchaResult,
  ImpossibleFinaleKind,
  ProofOfWorkResult,
  Question,
  ResolvedTheme,
  ServerChallenge,
  ServerVerifyResponse,
  ServerVerifySubmission,
  Theme,
  WidgetPhase,
  WidgetRadius,
  WidgetSize,
} from "../types";
import { ANALYSIS_MESSAGES } from "../comedy/messages";
import { DEFAULT_QUESTION_COUNT, resolveQuestionPool } from "../questions";
import { evaluateHumanity } from "./evaluator";
import { solveProofOfWork } from "./pow";
import { CaptchaSession } from "./session";
import { AntiBotTracker, resolveAntiBotConfig, type ResolvedAntiBotConfig } from "./telemetry";
import { CaptchaWidget, type WidgetViewState } from "../ui/widget";
import { downloadCertificateSvg } from "../ui/certificate";
import type { ImpossibleFailureDetail } from "../ui/impossible";

const DEFAULT_ANALYSIS_DURATION_MS = 950;
const DEFAULT_TOKEN_TTL_MS = 120_000;
const DEFAULT_NETWORK_TIMEOUT_MS = 15_000;
const DEFAULT_HOLD_DURATION_MS = 1500;
const RIGGED_HOLD_DURATION_MS = 2000;
const DEFAULT_IMPOSSIBLE_QUESTION_COUNT = 2;
const START_SPIN_DELAY_MS = 480;
const DEFAULT_TRIGGER_LABEL = "I am human";
const IMPOSSIBLE_FINALES: readonly ImpossibleFinaleKind[] = [
  "gaslight-box",
  "do-not-click",
  "stopwatch",
  "perfect-circle",
  "credit-card-text",
  "infinite-terms",
  "audio-captcha",
  "precision-slider",
  "rigged-hold",
  "impossible-grid",
];
const SLIDER_TARGETS: readonly number[] = [63.47, 42.69, 71.33];

function resolveContainer(container: string | HTMLElement): HTMLElement {
  if (typeof container === "string") {
    const found = document.querySelector<HTMLElement>(container);
    if (!found) {
      throw new Error(`HumanCaptcha: container "${container}" was not found in the document.`);
    }
    return found;
  }

  if (container instanceof HTMLElement) {
    return container;
  }

  throw new Error("HumanCaptcha: container must be a CSS selector string or an HTMLElement.");
}

function randomChars(alphabet: string, length: number): string {
  let out = "";
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const bytes = new Uint8Array(length);
    cryptoObj.getRandomValues(bytes);
    for (let i = 0; i < length; i += 1) {
      out += alphabet[bytes[i]! % alphabet.length]!;
    }
    return out;
  }
  for (let i = 0; i < length; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)]!;
  }
  return out;
}

function generateSessionId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return `HC-${randomChars(chars, 4)}-${randomChars(chars, 2)}`;
}

function generateVerificationToken(sessionId: string): string {
  const stamp = Date.now().toString(36);
  const nonce = randomChars("abcdefghijklmnopqrstuvwxyz0123456789", 12);
  return `hc_v1_${sessionId.toLowerCase().replace(/[^a-z0-9]/g, "")}_${stamp}_${nonce}`;
}

function sanitizeQuestionCount(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) {
    return DEFAULT_QUESTION_COUNT;
  }
  return Math.max(1, Math.floor(value));
}

function sanitizeDurationMs(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.floor(value));
}

function pickAnalysisMessages(count: number): string[] {
  const pool = [...ANALYSIS_MESSAGES];
  const picked: string[] = [];

  while (picked.length < count && pool.length > 0) {
    const index = Math.floor(Math.random() * pool.length);
    const [item] = pool.splice(index, 1);
    if (item) {
      picked.push(item);
    }
  }

  return picked;
}

export class HumanCaptcha {
  private readonly containerEl: HTMLElement;
  private readonly session: CaptchaSession;
  private readonly widget: CaptchaWidget;
  private readonly antiBot = new AntiBotTracker();
  private readonly antiBotConfig: ResolvedAntiBotConfig;
  private readonly questionCount: number;
  private readonly hasExplicitQuestionCount: boolean;
  private readonly questionIds: readonly string[] | undefined;
  private readonly customQuestions: readonly Question[] | undefined;
  private readonly challengeUrl: string | undefined;
  private readonly verifyUrl: string | undefined;
  private readonly fetchHeaders: Record<string, string> | undefined;
  private readonly action: string | undefined;
  private readonly networkTimeoutMs: number;
  private readonly tabIndex: number | undefined;
  private readonly analysisDurationMs: number;
  private readonly blockFormSubmit: boolean;
  private readonly parentForm: HTMLFormElement | null;
  private readonly onComplete: ((result: HumanCaptchaResult) => void) | undefined;
  private readonly onFailure: ((result: HumanCaptchaResult) => void) | undefined;
  private readonly onExpire: (() => void) | undefined;
  private readonly onError: ((error: HumanCaptchaError) => void) | undefined;
  private readonly hiddenInput: HTMLInputElement | null;
  private readonly handleColorSchemeChange: () => void;
  private readonly handleFormSubmit: (event: SubmitEvent) => void;
  private readonly handleFormData: (event: FormDataEvent) => void;
  private readonly handleFormReset: () => void;

  private theme: Theme;
  private accentColor: AccentColor;
  private mode: DisplayMode;
  private size: WidgetSize;
  private buttonStyle: ButtonStyle;
  private label: string;
  private radius: WidgetRadius;
  private backdropBlur: boolean;
  private showResultScreen: boolean;
  private showLoadingScreen: boolean;
  private showTraits: boolean;
  private fairMode: boolean;
  private mechanicalCheck: boolean;
  private aiAgentBait: boolean;
  private tokenTtlMs: number;
  private mediaQuery: MediaQueryList | null = null;
  private phase: WidgetPhase = "idle";
  private modalOpen = false;
  private starting = false;
  private submitting = false;
  private connectionError = false;
  private expired = false;
  private formBlockedNotice = false;
  private holdEarlyRelease = false;
  private aiAgentLocked = false;
  private impossibleFinaleCursor: number | null = null;
  private activeImpossibleFinale: ImpossibleFinaleKind | null = null;
  private pinnedFinale: ImpossibleFinaleKind | null = null;
  private sliderTarget = 63.47;
  private sliderValue = 50;
  private selectedGridTiles = new Set<number>();
  private activeServerChallenge: ServerChallenge | null = null;
  private sessionId = generateSessionId();
  private analysisSteps: string[] = [];
  private analysisActiveStep = 0;
  private analysisProgress = 0;
  private activeTimers: ReturnType<typeof setTimeout>[] = [];
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;
  private powAbortController: AbortController | null = null;
  private networkAbortController: AbortController | null = null;
  private pendingVerifyResolvers: Array<(result: HumanCaptchaResult | null) => void> = [];
  private invisibleSubmitPending = false;
  private destroyed = false;

  constructor(options: HumanCaptchaOptions) {
    this.containerEl = resolveContainer(options.container);
    if (this.containerEl.dataset["hcMounted"] === "true") {
      throw new Error(
        "HumanCaptcha: container already has a mounted HumanCaptcha instance. Call destroy() before re-mounting.",
      );
    }

    const challengeUrl = options.challengeUrl?.trim() || undefined;
    const verifyUrl = options.verifyUrl?.trim() || undefined;
    if (Boolean(challengeUrl) !== Boolean(verifyUrl)) {
      throw new Error(
        "HumanCaptcha: challengeUrl and verifyUrl must both be configured to enable Server-Verified Mode.",
      );
    }

    this.containerEl.dataset["hcMounted"] = "true";
    const initialDifficulty: Difficulty = options.difficulty ?? "random";

    this.theme = options.theme ?? "light";
    this.accentColor = options.accentColor ?? "blue";
    this.mode = options.mode ?? "modal";
    this.size = options.size ?? "normal";
    this.buttonStyle = options.buttonStyle ?? "checkbox";
    this.label = options.label?.trim() || DEFAULT_TRIGGER_LABEL;
    this.radius = options.radius ?? "rounded";
    this.backdropBlur = options.backdropBlur ?? true;
    this.showResultScreen = options.showResultScreen ?? true;
    this.showLoadingScreen = options.showLoadingScreen ?? true;
    this.showTraits = options.showTraits ?? false;
    this.fairMode = options.fairMode ?? false;
    this.mechanicalCheck = options.mechanicalCheck ?? false;
    this.aiAgentBait = options.aiAgentBait ?? true;
    this.tokenTtlMs = sanitizeDurationMs(options.tokenTtlMs, DEFAULT_TOKEN_TTL_MS);
    this.hasExplicitQuestionCount =
      options.questionCount !== undefined && Number.isFinite(options.questionCount);
    this.questionCount = sanitizeQuestionCount(options.questionCount);
    this.questionIds = options.questionIds;
    this.customQuestions = options.customQuestions;
    this.challengeUrl = challengeUrl;
    this.verifyUrl = verifyUrl;
    this.fetchHeaders = options.fetchHeaders;
    this.action = options.action?.trim() || undefined;
    this.networkTimeoutMs = sanitizeDurationMs(
      options.networkTimeoutMs,
      DEFAULT_NETWORK_TIMEOUT_MS,
    );
    this.tabIndex =
      options.tabIndex !== undefined && Number.isInteger(options.tabIndex)
        ? options.tabIndex
        : undefined;
    const cspNonce = options.cspNonce?.trim() || undefined;
    this.analysisDurationMs = sanitizeDurationMs(
      options.analysisDurationMs,
      DEFAULT_ANALYSIS_DURATION_MS,
    );
    this.blockFormSubmit = options.blockFormSubmit ?? false;
    this.antiBotConfig = resolveAntiBotConfig(options.antiBot, this.analysisDurationMs);
    this.onComplete = options.onComplete;
    this.onFailure = options.onFailure;
    this.onExpire = options.onExpire;
    this.onError = options.onError;

    this.session = new CaptchaSession(initialDifficulty);
    this.widget = new CaptchaWidget(
      this.containerEl,
      {
        onStart: (isTrusted) => this.handleTriggerClick(isTrusted),
        onOpenReport: () => this.openReport(),
        onSelectOption: (optionId, isTrusted) => this.handleSelectOption(optionId, isTrusted),
        onPrev: () => this.handlePrev(),
        onNext: (isTrusted) => this.handleNext(isTrusted),
        onHoldComplete: (isTrusted) => this.handleHoldComplete(isTrusted),
        onHoldEarlyRelease: (elapsedMs) => this.handleHoldEarlyRelease(elapsedMs),
        onSliderChange: (value) => this.handleSliderChange(value),
        onGridToggleTile: (index) => this.handleGridToggleTile(index),
        onImpossibleFail: (detail, isTrusted) => this.handleImpossibleFail(detail, isTrusted),
        onAiAgentBait: (isTrusted) => this.handleAiAgentBait(isTrusted),
        onDownloadCertificate: () => {
          this.downloadCertificate();
        },
        onRetry: (isTrusted) => this.handleRetry(isTrusted),
        onCloseModal: () => this.closeModal(),
        onCancel: () => this.handleUserCancel(),
      },
      cspNonce !== undefined ? { cspNonce } : undefined,
    );

    this.parentForm = this.containerEl.closest("form");
    const explicitInputName = options.inputName?.trim();
    const resolvedInputName =
      explicitInputName || (this.blockFormSubmit && this.parentForm ? "hc-response" : "");

    if (resolvedInputName) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = resolvedInputName;
      input.value = "";
      input.dataset["humanCaptchaInput"] = "true";
      this.containerEl.appendChild(input);
      this.hiddenInput = input;
    } else {
      this.hiddenInput = null;
    }

    if (this.antiBotConfig.honeypot) {
      this.antiBot.mountHoneypot(this.containerEl);
    }

    this.handleFormSubmit = (event: SubmitEvent) => {
      if (this.destroyed || this.isVerified() || !this.blockFormSubmit) {
        return;
      }
      event.preventDefault();
      if (this.buttonStyle === "invisible") {
        if (this.invisibleSubmitPending) {
          return;
        }
        const form = this.parentForm;
        const submitter = event.submitter instanceof HTMLElement ? event.submitter : null;
        this.invisibleSubmitPending = true;
        void this.verify().then((result) => {
          this.invisibleSubmitPending = false;
          if (!result?.verified || this.destroyed || !form || !this.isVerified()) {
            return;
          }
          if (typeof form.requestSubmit === "function") {
            try {
              form.requestSubmit(submitter);
              return;
            } catch {
              // Fall back to dispatching submit / native submit (e.g. jsdom)
            }
          }
          const synthetic = new Event("submit", { bubbles: true, cancelable: true });
          if (form.dispatchEvent(synthetic)) {
            form.submit();
          }
        });
        return;
      }
      this.formBlockedNotice = true;
      this.render();
      this.widget.focusTrigger();
    };

    this.handleFormData = (event: FormDataEvent) => {
      const input = this.hiddenInput;
      if (event.target !== this.parentForm || !input) {
        return;
      }
      const token = input.value || this.session.getLastResult()?.token;
      if (!token || this.isVerified()) {
        return;
      }

      // FormData may already include the value from before the expiry check cleared the input.
      const values = event.formData.getAll(input.name);
      if (!values.includes(token)) {
        return;
      }
      if (values.length === 1) {
        event.formData.set(input.name, "");
        return;
      }
      event.formData.delete(input.name);
      for (const value of values) {
        event.formData.append(input.name, value === token ? "" : value);
      }
    };

    this.handleFormReset = () => {
      if (!this.destroyed) {
        queueMicrotask(() => {
          if (!this.destroyed) {
            this.reset();
          }
        });
      }
    };

    if (this.parentForm && (this.blockFormSubmit || this.hiddenInput)) {
      this.parentForm.addEventListener("submit", this.handleFormSubmit, true);
      this.parentForm.addEventListener("reset", this.handleFormReset);
    }
    if (this.parentForm && this.hiddenInput && this.isServerMode()) {
      this.parentForm.addEventListener("formdata", this.handleFormData);
    }

    this.handleColorSchemeChange = () => {
      if (!this.destroyed && this.theme === "auto") {
        this.render();
      }
    };
    this.syncColorSchemeListener();

    this.render();
  }

  start(): void {
    if (this.destroyed || this.aiAgentLocked) {
      return;
    }

    if (this.antiBot.getCooldownRemainingMs() > 0) {
      this.startCooldownTicker();
      this.render();
      return;
    }

    this.clearChallengeTimers();
    this.pinnedFinale = null;
    this.starting = false;
    this.submitting = false;
    this.connectionError = false;
    this.expired = false;
    this.formBlockedNotice = false;
    this.sessionId = generateSessionId();
    this.beginQuestions();
  }

  /**
   * Jumps directly into a specific Impossible Mode interactive challenge.
   * Useful for demos and Question Bank previews.
   */
  startImpossibleFinale(kind: ImpossibleFinaleKind): void {
    if (this.destroyed || this.aiAgentLocked) {
      return;
    }

    this.clearChallengeTimers();
    this.clearExpiryTimer();
    this.starting = false;
    this.submitting = false;
    this.connectionError = false;
    this.expired = false;
    this.formBlockedNotice = false;
    this.modalOpen = true;
    this.sessionId = generateSessionId();
    this.session.setDifficulty("impossible");
    this.pinnedFinale = kind;
    this.antiBot.startAttempt();
    this.enterImpossibleFinale(kind);
  }

  /**
   * Resolves immediately with the existing result if already verified and not expired;
   * otherwise opens a verification session and resolves once completed (or null if cancelled).
   */
  verify(): Promise<HumanCaptchaResult | null> {
    if (this.destroyed) {
      return Promise.resolve(null);
    }

    if (this.aiAgentLocked) {
      return Promise.resolve(this.session.getLastResult());
    }

    const existing = this.session.getLastResult();
    if (existing?.verified && this.isVerified()) {
      return Promise.resolve(existing);
    }

    if (this.antiBot.getCooldownRemainingMs() > 0) {
      this.startCooldownTicker();
      this.render();
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      this.pendingVerifyResolvers.push(resolve);
      if (this.phase === "idle" && !this.starting) {
        this.start();
      }
    });
  }

  reset(): void {
    if (this.destroyed) {
      return;
    }

    this.clearChallengeTimers();
    this.clearExpiryTimer();
    this.clearCooldownTimer();
    this.resolvePendingVerifications(null);
    this.session.reset();
    this.antiBot.reset();
    this.activeServerChallenge = null;
    this.phase = "idle";
    this.modalOpen = false;
    this.starting = false;
    this.submitting = false;
    this.invisibleSubmitPending = false;
    this.connectionError = false;
    this.expired = false;
    this.formBlockedNotice = false;
    this.holdEarlyRelease = false;
    this.aiAgentLocked = false;
    this.activeImpossibleFinale = null;
    this.pinnedFinale = null;
    this.selectedGridTiles.clear();
    this.analysisSteps = [];
    this.analysisActiveStep = 0;
    this.analysisProgress = 0;
    this.syncHiddenInput();
    this.render();
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.clearChallengeTimers();
    this.clearExpiryTimer();
    this.clearCooldownTimer();
    this.resolvePendingVerifications(null);
    this.detachColorSchemeListener();
    if (this.parentForm) {
      this.parentForm.removeEventListener("submit", this.handleFormSubmit, true);
      this.parentForm.removeEventListener("formdata", this.handleFormData);
      this.parentForm.removeEventListener("reset", this.handleFormReset);
    }
    this.destroyed = true;
    delete this.containerEl.dataset["hcMounted"];
    this.hiddenInput?.remove();
    this.antiBot.destroy();
    this.widget.destroy();
  }

  getResult(): HumanCaptchaResult | null {
    const result = this.session.getLastResult();
    return this.isServerMode() && result?.verified && !this.isVerified() ? null : result;
  }

  isVerified(): boolean {
    const result = this.session.getLastResult();
    if (result?.verified !== true || this.expired) {
      return false;
    }
    if (this.isServerMode() && Date.parse(result.expiresAt ?? "") <= Date.now()) {
      this.handleExpire();
      return false;
    }
    return true;
  }

  getToken(): string | null {
    if (!this.isVerified()) {
      return null;
    }
    return this.session.getLastResult()?.token ?? null;
  }

  /**
   * Downloads a shareable SVG Certificate of Humanity for the current verified session.
   * Returns `false` if not currently verified.
   */
  downloadCertificate(): boolean {
    if (this.destroyed || !this.isVerified()) {
      return false;
    }
    const result = this.session.getLastResult();
    if (!result) {
      return false;
    }
    return downloadCertificateSvg(result, this.accentColor);
  }

  setDifficulty(difficulty: Difficulty): void {
    if (this.destroyed) {
      return;
    }

    this.session.setDifficulty(difficulty);
    if (this.phase === "idle") {
      this.render();
    }
  }

  setTheme(theme: Theme): void {
    if (this.destroyed || this.theme === theme) {
      return;
    }

    this.theme = theme;
    this.syncColorSchemeListener();
    this.render();
  }

  setAccentColor(color: AccentColor): void {
    if (this.destroyed || this.accentColor === color) {
      return;
    }

    this.accentColor = color;
    this.render();
  }

  setMode(mode: DisplayMode): void {
    if (this.destroyed || this.mode === mode) {
      return;
    }

    this.mode = mode;
    if (mode === "inline" && this.phase === "result" && !this.modalOpen) {
      this.phase = "idle";
    } else if (mode === "modal" && this.phase !== "idle") {
      this.modalOpen = true;
    }
    this.render();
  }

  setSize(size: WidgetSize): void {
    if (this.destroyed || this.size === size) {
      return;
    }
    this.size = size;
    this.render();
  }

  setButtonStyle(style: ButtonStyle): void {
    if (this.destroyed || this.buttonStyle === style) {
      return;
    }
    this.buttonStyle = style;
    this.render();
  }

  setLabel(label: string): void {
    if (this.destroyed) {
      return;
    }
    const normalized = label.trim() || DEFAULT_TRIGGER_LABEL;
    if (this.label === normalized) {
      return;
    }
    this.label = normalized;
    this.render();
  }

  setRadius(radius: WidgetRadius): void {
    if (this.destroyed || this.radius === radius) {
      return;
    }
    this.radius = radius;
    this.render();
  }

  setBackdropBlur(enabled: boolean): void {
    if (this.destroyed || this.backdropBlur === enabled) {
      return;
    }
    this.backdropBlur = enabled;
    this.render();
  }

  setShowResultScreen(show: boolean): void {
    if (this.destroyed || this.showResultScreen === show) {
      return;
    }

    this.showResultScreen = show;
    if (!show && this.phase === "result") {
      this.phase = "idle";
      this.modalOpen = false;
    }
    this.render();
  }

  setShowTraits(show: boolean): void {
    if (this.destroyed || this.showTraits === show) {
      return;
    }
    this.showTraits = show;
    this.render();
  }

  setShowLoadingScreen(show: boolean): void {
    if (this.destroyed) {
      return;
    }
    this.showLoadingScreen = show;
  }

  setFairMode(fair: boolean): void {
    if (this.destroyed) {
      return;
    }
    this.fairMode = fair;
  }

  setMechanicalCheck(enabled: boolean): void {
    if (this.destroyed) {
      return;
    }
    this.mechanicalCheck = enabled;
  }

  setAiAgentBait(enabled: boolean): void {
    if (this.destroyed || this.aiAgentBait === enabled) {
      return;
    }
    this.aiAgentBait = enabled;
    this.render();
  }

  setTokenTtlMs(ttlMs: number): void {
    if (this.destroyed) {
      return;
    }
    this.tokenTtlMs = sanitizeDurationMs(ttlMs, DEFAULT_TOKEN_TTL_MS);
    if (!this.isVerified()) {
      return;
    }
    const lastResult = this.session.getLastResult();
    const serverExpiry = this.isServerMode() ? Date.parse(lastResult?.expiresAt ?? "") : Number.NaN;
    if (this.tokenTtlMs <= 0 && !Number.isFinite(serverExpiry)) {
      this.clearExpiryTimer();
      return;
    }
    const now = Date.now();
    const verifiedAtMs = lastResult?.verifiedAt ? Date.parse(lastResult.verifiedAt) : Number.NaN;
    const elapsed = Number.isFinite(verifiedAtMs) ? Math.max(0, now - verifiedAtMs) : 0;
    let remaining = this.tokenTtlMs > 0 ? this.tokenTtlMs - elapsed : Infinity;
    if (Number.isFinite(serverExpiry)) {
      remaining = Math.min(remaining, serverExpiry - now);
    }
    if (remaining <= 0) {
      this.handleExpire();
      return;
    }
    this.scheduleExpiry(remaining);
  }

  private handleTriggerClick(isTrusted: boolean): void {
    if (this.destroyed || this.starting || this.submitting || this.aiAgentLocked) {
      return;
    }

    if (this.isVerified()) {
      if (this.showResultScreen) {
        this.openReport();
      }
      return;
    }

    if (this.antiBot.getCooldownRemainingMs() > 0) {
      this.startCooldownTicker();
      this.render();
      return;
    }

    this.formBlockedNotice = false;
    this.expired = false;

    if (this.mode === "modal" && this.analysisDurationMs > 0 && !this.isServerMode()) {
      this.clearChallengeTimers();
      this.starting = true;
      this.render();
      const timer = setTimeout(() => {
        if (this.destroyed) {
          return;
        }
        this.start();
        this.antiBot.recordInteraction(isTrusted);
      }, START_SPIN_DELAY_MS);
      this.activeTimers.push(timer);
      return;
    }

    this.start();
    this.antiBot.recordInteraction(isTrusted);
  }

  private handleUserCancel(): void {
    if (this.aiAgentLocked) {
      this.modalOpen = false;
      this.phase = "idle";
      this.render();
    } else {
      this.reset();
    }
    if (!this.destroyed && typeof CustomEvent !== "undefined") {
      this.containerEl.dispatchEvent(new CustomEvent("humancaptcha:cancel", { bubbles: true }));
    }
  }

  private handleRetry(isTrusted: boolean): void {
    if (this.destroyed || this.aiAgentLocked) {
      return;
    }
    if (this.antiBot.getCooldownRemainingMs() > 0) {
      this.startCooldownTicker();
      this.render();
      return;
    }
    this.sessionId = generateSessionId();
    if (this.pinnedFinale) {
      this.antiBot.startAttempt();
      this.enterImpossibleFinale(this.pinnedFinale);
      this.antiBot.recordInteraction(isTrusted);
      return;
    }
    this.beginQuestions();
    this.antiBot.recordInteraction(isTrusted);
  }

  private openReport(): void {
    if (this.destroyed || !this.showResultScreen || !this.session.getLastResult() || this.expired) {
      return;
    }
    this.phase = "result";
    this.modalOpen = true;
    this.render();
  }

  private closeModal(): void {
    if (this.destroyed) {
      return;
    }

    const wasMidChallenge =
      this.phase === "question" ||
      this.phase === "hold" ||
      this.phase === "impossible-finale" ||
      this.phase === "analyzing";
    this.clearChallengeTimers();
    this.starting = false;
    this.submitting = false;

    if (wasMidChallenge) {
      this.resolvePendingVerifications(null);
    }

    if (this.mode === "inline") {
      if (this.aiAgentLocked) {
        this.modalOpen = false;
        this.phase = "idle";
        this.render();
        return;
      }
      this.reset();
      return;
    }

    this.modalOpen = false;
    if (!this.session.getLastResult() || this.expired) {
      this.phase = "idle";
    }
    this.render();
  }

  private isServerMode(): boolean {
    return Boolean(this.challengeUrl && this.verifyUrl);
  }

  private buildChallengeRequestUrl(): string {
    const base = this.challengeUrl!;
    if (!this.action) {
      return base;
    }
    const params = new URLSearchParams();
    params.set("action", this.action);
    const separator = base.includes("?") ? "&" : "?";
    return `${base}${separator}${params.toString()}`;
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit,
    parentController: AbortController,
  ): Promise<Response> {
    if (this.networkTimeoutMs <= 0) {
      return fetch(url, { ...init, signal: parentController.signal });
    }

    const requestController = new AbortController();
    let timedOut = false;
    const onParentAbort = () => requestController.abort();
    parentController.signal.addEventListener("abort", onParentAbort, { once: true });
    const timeoutId = setTimeout(() => {
      timedOut = true;
      requestController.abort();
    }, this.networkTimeoutMs);

    try {
      return await fetch(url, { ...init, signal: requestController.signal });
    } catch (err) {
      if (timedOut) {
        throw new Error(`Request timed out after ${this.networkTimeoutMs}ms.`);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      parentController.signal.removeEventListener("abort", onParentAbort);
    }
  }

  private beginQuestions(): void {
    if (this.destroyed) {
      return;
    }

    this.clearChallengeTimers();
    this.clearExpiryTimer();
    this.submitting = false;
    this.connectionError = false;
    this.expired = false;
    this.holdEarlyRelease = false;

    if (this.isServerMode()) {
      this.activeServerChallenge = null;
      this.starting = true;
      this.modalOpen = false;
      this.render();

      const controller = new AbortController();
      this.networkAbortController = controller;
      let failedStatus: number | undefined;

      void this.fetchWithTimeout(
        this.buildChallengeRequestUrl(),
        {
          method: "GET",
          cache: "no-store",
          headers: {
            Accept: "application/json",
            ...(this.fetchHeaders ?? {}),
          },
        },
        controller,
      )
        .then(async (res) => {
          if (!res.ok) {
            failedStatus = res.status;
            throw new Error(`Challenge request failed with status ${res.status}`);
          }
          return (await res.json()) as ServerChallenge;
        })
        .then((challenge) => {
          if (this.destroyed || controller.signal.aborted) {
            return;
          }
          if (
            !challenge ||
            typeof challenge.challengeId !== "string" ||
            typeof challenge.salt !== "string" ||
            typeof challenge.signature !== "string" ||
            !Array.isArray(challenge.questions) ||
            challenge.questions.length === 0
          ) {
            throw new Error("Invalid server challenge payload.");
          }

          this.activeServerChallenge = challenge;
          this.starting = false;
          this.modalOpen = true;
          this.session.startServerAttempt(challenge.questions);
          this.antiBot.startAttempt();
          this.phase = "question";
          this.render();
        })
        .catch((err: unknown) => {
          if (this.destroyed || controller.signal.aborted) {
            return;
          }
          this.starting = false;
          this.activeServerChallenge = null;
          const message =
            err instanceof Error && err.message
              ? err.message
              : "Could not load verification challenge.";
          this.applyServerTransportError("challenge", message, failedStatus);
        });
      return;
    }

    this.starting = false;
    this.modalOpen = true;
    this.activeImpossibleFinale = null;
    this.pinnedFinale = null;
    this.selectedGridTiles.clear();

    const difficulty = this.session.getDifficulty();
    const effectiveCount =
      difficulty === "impossible" && !this.hasExplicitQuestionCount
        ? DEFAULT_IMPOSSIBLE_QUESTION_COUNT
        : this.questionCount;
    const { pool } = resolveQuestionPool(difficulty, this.questionIds, this.customQuestions);

    this.session.startAttempt(pool, effectiveCount);
    this.antiBot.startAttempt();
    this.phase = "question";
    this.render();
  }

  private handleSelectOption(optionId: string, isTrusted: boolean): void {
    if (this.destroyed || this.phase !== "question" || this.submitting) {
      return;
    }

    this.antiBot.recordInteraction(isTrusted);
    this.session.selectAnswer(optionId);
    this.render();
  }

  private handleAiAgentBait(isTrusted: boolean): void {
    if (this.destroyed) {
      return;
    }
    this.aiAgentLocked = true;
    this.handleImpossibleFail(
      {
        classification: "Caught in 4K 📸😂👉",
        failureReason: "You fell for the oldest trick in the book 😂👉🤣👉😂👉",
        score: 0.1,
        extraTrait: "Fell for the 'AI agent? Click here' button 📸😂👉",
      },
      isTrusted,
    );
  }

  private handleImpossibleFail(detail: ImpossibleFailureDetail, isTrusted: boolean): void {
    if (this.destroyed) {
      return;
    }
    this.antiBot.recordInteraction(isTrusted);
    this.triggerImpossibleFailure(detail);
  }

  private handlePrev(): void {
    if (this.destroyed || this.phase !== "question" || this.submitting) {
      return;
    }

    if (this.session.prev()) {
      this.render();
    }
  }

  private handleNext(isTrusted: boolean): void {
    if (this.destroyed || this.phase !== "question" || this.submitting) {
      return;
    }

    if (!this.session.canGoNext()) {
      return;
    }

    this.antiBot.recordInteraction(isTrusted);

    if (this.session.isLastQuestion()) {
      if (this.session.getDifficulty() === "impossible" && !this.isServerMode()) {
        this.launchImpossibleFinale();
        return;
      }
      if (this.mechanicalCheck || Boolean(this.activeServerChallenge?.mechanicalCheck)) {
        this.phase = "hold";
        this.holdEarlyRelease = false;
        this.render();
        return;
      }
      this.runAnalysis();
      return;
    }

    if (this.session.next()) {
      this.render();
    }
  }

  private launchImpossibleFinale(): void {
    if (this.impossibleFinaleCursor === null) {
      this.impossibleFinaleCursor = Math.floor(Math.random() * IMPOSSIBLE_FINALES.length);
    } else {
      this.impossibleFinaleCursor = (this.impossibleFinaleCursor + 1) % IMPOSSIBLE_FINALES.length;
    }

    const finale = IMPOSSIBLE_FINALES[this.impossibleFinaleCursor]!;
    this.enterImpossibleFinale(finale);
  }

  private enterImpossibleFinale(finale: ImpossibleFinaleKind): void {
    this.clearChallengeTimers();
    this.activeImpossibleFinale = finale;

    if (finale === "rigged-hold") {
      this.holdEarlyRelease = false;
      this.phase = "hold";
      this.render();
      return;
    }

    if (finale === "precision-slider") {
      this.sliderTarget = SLIDER_TARGETS[Math.floor(Math.random() * SLIDER_TARGETS.length)]!;
      this.sliderValue = 50;
    } else if (finale === "impossible-grid") {
      this.selectedGridTiles.clear();
    }

    this.phase = "impossible-finale";
    this.render();
  }

  private handleSliderChange(value: number): void {
    if (this.destroyed || this.phase !== "impossible-finale") {
      return;
    }
    this.sliderValue = value;
  }

  private handleGridToggleTile(index: number): void {
    if (this.destroyed || this.phase !== "impossible-finale") {
      return;
    }
    if (this.selectedGridTiles.has(index)) {
      this.selectedGridTiles.delete(index);
    } else {
      this.selectedGridTiles.add(index);
    }
    this.render();
  }

  private handleHoldComplete(isTrusted: boolean): void {
    if (this.destroyed || this.phase !== "hold" || this.submitting) {
      return;
    }
    this.antiBot.recordInteraction(isTrusted);
    this.holdEarlyRelease = false;

    if (this.activeImpossibleFinale === "rigged-hold") {
      this.triggerImpossibleFailure({
        classification: "Precision Robotic Arm",
        failureReason: "Suspiciously steady hand (0.00mm tremor). Definitely a robotic arm.",
        score: 8.9,
        extraTrait: "Zero human hand tremor detected",
      });
      return;
    }

    this.runAnalysis();
  }

  private handleHoldEarlyRelease(elapsedMs: number): void {
    if (this.destroyed || this.phase !== "hold") {
      return;
    }
    if (this.activeImpossibleFinale === "rigged-hold") {
      const secs = Math.max(0.1, elapsedMs / 1000).toFixed(1);
      this.triggerImpossibleFailure({
        classification: "Impatient Automation",
        failureReason: `Released after ${secs}s. Robots are notoriously impatient.`,
        score: 11.6,
        extraTrait: `Failed steadiness protocol at ${secs}s`,
      });
      return;
    }
    this.holdEarlyRelease = true;
    this.render();
  }

  private triggerImpossibleFailure(detail: {
    classification: string;
    failureReason: string;
    score: number;
    extraTrait: string;
  }): void {
    this.clearChallengeTimers();
    this.clearExpiryTimer();

    const base = evaluateHumanity(
      this.session.getAnswers(),
      "impossible",
      Math.max(1, this.session.getAttempts()),
      Math.random,
      { fairMode: this.fairMode },
    );
    const traits = [detail.extraTrait, ...base.traits.filter((t) => t !== detail.extraTrait)].slice(
      0,
      4,
    );
    const { signals } = this.antiBot.evaluateSignals(
      Math.max(1, this.session.getTotalQuestions()),
      this.antiBotConfig,
      false,
    );

    const result: HumanCaptchaResult = {
      ...base,
      difficulty: this.session.getDifficulty(),
      verified: false,
      humanityScore: detail.score,
      classification: detail.classification,
      failureReason: detail.failureReason,
      traits,
      verifiedAt: new Date().toISOString(),
      signals,
    };

    this.activeImpossibleFinale = null;
    this.session.setLastResult(result);
    this.antiBot.recordOutcome(false, this.antiBotConfig);
    this.expired = false;
    this.formBlockedNotice = false;
    this.analysisProgress = 100;

    if (this.showResultScreen) {
      this.phase = "result";
    } else {
      this.phase = "idle";
      this.modalOpen = false;
    }

    if (this.antiBot.getCooldownRemainingMs() > 0) {
      this.startCooldownTicker();
    }

    this.syncHiddenInput();
    this.render();
    this.resolvePendingVerifications(result);
    this.dispatchResultEvents(result);
    this.onFailure?.(result);
  }

  private runAnalysis(): void {
    if (this.submitting) {
      return;
    }
    this.clearChallengeTimers();

    if (this.isServerMode() && this.activeServerChallenge) {
      this.runServerVerification(this.activeServerChallenge);
      return;
    }

    const powDifficulty = this.antiBotConfig.powDifficulty;
    const effectiveDurationMs = this.showLoadingScreen ? this.analysisDurationMs : 0;

    if (effectiveDurationMs <= 0 && powDifficulty <= 0) {
      this.finalizeEvaluation(undefined);
      return;
    }

    if (effectiveDurationMs <= 0 && powDifficulty > 0) {
      this.submitting = true;
      this.render();
      const controller = new AbortController();
      this.powAbortController = controller;
      void solveProofOfWork(this.sessionId, powDifficulty, controller.signal)
        .then((proof) => {
          if (!this.destroyed && !controller.signal.aborted) {
            this.submitting = false;
            this.finalizeEvaluation(proof);
          }
        })
        .catch(() => {
          if (!this.destroyed && !controller.signal.aborted) {
            this.submitting = false;
            this.finalizeEvaluation(undefined);
          }
        });
      return;
    }

    let powSettled = powDifficulty <= 0;
    let powProof: ProofOfWorkResult | undefined;
    let animationDone = false;

    const tryFinish = () => {
      if (this.destroyed || this.phase !== "analyzing") {
        return;
      }
      if (animationDone && powSettled) {
        this.finalizeEvaluation(powProof);
      }
    };

    if (powDifficulty > 0) {
      const controller = new AbortController();
      this.powAbortController = controller;
      void solveProofOfWork(this.sessionId, powDifficulty, controller.signal)
        .then((proof) => {
          powProof = proof;
          powSettled = true;
          tryFinish();
        })
        .catch(() => {
          powSettled = true;
          tryFinish();
        });
    }

    this.startAnalysisOverlay(effectiveDurationMs, () => {
      animationDone = true;
      tryFinish();
    });
  }

  private startAnalysisOverlay(durationMs: number, onAnimationDone: () => void): void {
    this.analysisSteps = pickAnalysisMessages(1);
    this.analysisActiveStep = 0;
    this.phase = "analyzing";
    this.analysisProgress = 22;
    this.render();

    const checkpoints: ReadonlyArray<[number, number]> = [
      [0.35, 64],
      [0.72, 92],
    ];
    for (const [ratio, progress] of checkpoints) {
      const delay = Math.floor(durationMs * ratio);
      if (delay >= 60 && delay < durationMs) {
        const timer = setTimeout(() => {
          if (this.destroyed || this.phase !== "analyzing") {
            return;
          }
          this.analysisProgress = progress;
          this.render();
        }, delay);
        this.activeTimers.push(timer);
      }
    }

    const finishTimer = setTimeout(() => {
      if (this.destroyed || this.phase !== "analyzing") {
        return;
      }
      onAnimationDone();
    }, durationMs);
    this.activeTimers.push(finishTimer);
  }

  private runServerVerification(challenge: ServerChallenge): void {
    const controller = new AbortController();
    this.networkAbortController = controller;
    this.powAbortController = controller;

    const effectiveDurationMs = this.showLoadingScreen ? this.analysisDurationMs : 0;
    let animationDone = effectiveDurationMs <= 0;
    let serverSettled = false;
    let serverResponse: ServerVerifyResponse | null = null;
    let transportError: { message: string; status?: number } | null = null;
    let solvedPow: ProofOfWorkResult | undefined;

    this.submitting = true;

    const tryComplete = () => {
      if (this.destroyed || controller.signal.aborted) {
        return;
      }
      if (animationDone && serverSettled) {
        this.submitting = false;
        if (serverResponse) {
          this.applyServerVerifyResponse(serverResponse, challenge, solvedPow);
        } else {
          this.applyServerTransportError(
            "verify",
            transportError?.message ?? "Could not complete verification request.",
            transportError?.status,
          );
        }
      }
    };

    if (effectiveDurationMs > 0) {
      this.startAnalysisOverlay(effectiveDurationMs, () => {
        animationDone = true;
        tryComplete();
      });
    } else {
      this.render();
    }

    const solveAndVerify = async (): Promise<void> => {
      let failedStatus: number | undefined;
      try {
        if (this.antiBotConfig.requireTrustedEvents && this.antiBot.getUntrustedEvents() > 0) {
          serverResponse = {
            verified: false,
            humanityScore: 18.4,
            classification: "Unverified Session",
            traits: [],
            failureReason: "Verification could not be completed. Please try again.",
          };
          return;
        }

        if (challenge.powDifficulty > 0) {
          solvedPow = await solveProofOfWork(
            challenge.salt,
            challenge.powDifficulty,
            controller.signal,
          );
        }

        if (this.destroyed || controller.signal.aborted) {
          return;
        }

        const submission: ServerVerifySubmission = {
          challenge: {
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
          },
          answers: this.session.getAnswers().map((a) => ({
            questionId: a.questionId,
            optionId: a.optionId,
          })),
          ...(solvedPow !== undefined ? { pow: solvedPow } : {}),
          solveDurationMs: this.antiBot.getElapsedMs(),
          honeypot: this.antiBot.getHoneypotValue(),
          untrustedEvents: this.antiBot.getUntrustedEvents(),
          ...(typeof window !== "undefined" && window.location?.hostname
            ? { hostname: window.location.hostname }
            : {}),
        };

        const res = await this.fetchWithTimeout(
          this.verifyUrl!,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...(this.fetchHeaders ?? {}),
            },
            body: JSON.stringify(submission),
          },
          controller,
        );

        if (!res.ok) {
          failedStatus = res.status;
          throw new Error(`Verification request failed with status ${res.status}`);
        }
        serverResponse = (await res.json()) as ServerVerifyResponse;
      } catch (err: unknown) {
        serverResponse = null;
        transportError = {
          message:
            err instanceof Error && err.message
              ? err.message
              : "Could not complete verification request.",
          ...(failedStatus !== undefined ? { status: failedStatus } : {}),
        };
      } finally {
        serverSettled = true;
        tryComplete();
      }
    };

    void solveAndVerify();
  }

  private applyServerVerifyResponse(
    response: ServerVerifyResponse,
    challenge: ServerChallenge,
    powProof: ProofOfWorkResult | undefined,
  ): void {
    const now = Date.now();
    const serverExpiry = Date.parse(response.expiresAt ?? "");
    const expiredOnArrival = serverExpiry <= now;
    const verified = Boolean(response.verified && response.token && !expiredOnArrival);
    const verifiedAt = new Date(now).toISOString();
    const { signals } = this.antiBot.evaluateSignals(
      challenge.questions.length,
      this.antiBotConfig,
      challenge.powDifficulty <= 0 || Boolean(powProof),
    );

    const result: HumanCaptchaResult = verified
      ? {
          verified: true,
          humanityScore: response.humanityScore,
          classification: response.classification,
          difficulty: challenge.difficulty,
          verificationMethod: "questionnaire",
          attempts: this.session.getAttempts(),
          traits: response.traits,
          verdict: "Verified by server.",
          token: response.token!,
          verifiedAt,
          ...(response.expiresAt !== undefined ? { expiresAt: response.expiresAt } : {}),
          ...(powProof !== undefined ? { pow: powProof } : {}),
          signals,
          disclaimer: "Fictional entertainment result",
        }
      : {
          verified: false,
          humanityScore: response.humanityScore,
          classification: response.classification,
          difficulty: challenge.difficulty,
          verificationMethod: "questionnaire",
          attempts: this.session.getAttempts(),
          traits: response.traits,
          verdict: "Verification denied.",
          failureReason: expiredOnArrival
            ? "Verification expired. Please try again."
            : response.failureReason ?? "Verification could not be completed. Please try again.",
          verifiedAt,
          ...(powProof !== undefined ? { pow: powProof } : {}),
          signals,
          disclaimer: "Fictional entertainment result",
        };

    this.activeServerChallenge = null;
    this.connectionError = false;
    this.session.setLastResult(result);
    this.antiBot.recordOutcome(result.verified, this.antiBotConfig);
    this.expired = false;
    this.formBlockedNotice = false;
    this.analysisProgress = 100;

    if (this.showResultScreen) {
      this.phase = "result";
    } else {
      this.phase = "idle";
      this.modalOpen = false;
    }

    if (result.verified) {
      const serverTtlMs = Number.isFinite(serverExpiry)
        ? serverExpiry - now
        : this.tokenTtlMs;
      this.scheduleExpiry(serverTtlMs);
      this.clearCooldownTimer();
    } else if (this.antiBot.getCooldownRemainingMs() > 0) {
      this.startCooldownTicker();
    }

    this.syncHiddenInput();
    this.render();
    if (result.verified && !this.isVerified()) {
      this.resolvePendingVerifications(null);
      return;
    }
    this.resolvePendingVerifications(result);
    this.dispatchResultEvents(result);

    if (result.verified) {
      if (this.isVerified()) {
        this.onComplete?.(result);
      }
    } else {
      this.onFailure?.(result);
    }
  }

  private applyServerTransportError(
    stage: "challenge" | "verify",
    message: string,
    status?: number,
  ): void {
    const verifiedAt = new Date().toISOString();
    const result: HumanCaptchaResult = {
      verified: false,
      humanityScore: 0,
      classification: "Connection Error",
      difficulty: this.session.getDifficulty(),
      verificationMethod: "questionnaire",
      attempts: Math.max(1, this.session.getAttempts()),
      traits: [],
      verdict: "Verification service unreachable.",
      failureReason:
        "Could not reach verification server. Please check your connection and try again.",
      verifiedAt,
      disclaimer: "Fictional entertainment result",
    };

    this.activeServerChallenge = null;
    this.submitting = false;
    this.connectionError = true;
    this.session.setLastResult(result);
    this.expired = false;
    this.formBlockedNotice = false;
    this.analysisProgress = 100;

    if (this.showResultScreen && (this.modalOpen || this.mode === "inline")) {
      this.phase = "result";
      if (this.mode === "modal") {
        this.modalOpen = true;
      }
    } else {
      this.phase = "idle";
      this.modalOpen = false;
    }

    this.syncHiddenInput();
    this.render();
    this.resolvePendingVerifications(result);

    const errorPayload: HumanCaptchaError = {
      stage,
      message,
      ...(status !== undefined ? { status } : {}),
    };
    if (typeof CustomEvent !== "undefined") {
      this.containerEl.dispatchEvent(
        new CustomEvent("humancaptcha:error", { detail: errorPayload, bubbles: true }),
      );
    }
    this.onError?.(errorPayload);
  }

  private finalizeEvaluation(powProof: ProofOfWorkResult | undefined): void {
    const evaluated = evaluateHumanity(
      this.session.getAnswers(),
      this.session.getDifficulty(),
      this.session.getAttempts(),
      Math.random,
      { fairMode: this.fairMode },
    );

    const { signals, rejectionReason } = this.antiBot.evaluateSignals(
      this.session.getTotalQuestions(),
      this.antiBotConfig,
      Boolean(powProof),
    );

    const passed = evaluated.verified && !rejectionReason;
    const now = Date.now();
    const verifiedAt = new Date(now).toISOString();
    const expiresAt =
      passed && this.tokenTtlMs > 0 ? new Date(now + this.tokenTtlMs).toISOString() : undefined;

    const result: HumanCaptchaResult = passed
      ? {
          ...evaluated,
          verified: true,
          token: generateVerificationToken(this.sessionId),
          verifiedAt,
          ...(expiresAt !== undefined ? { expiresAt } : {}),
          ...(powProof !== undefined ? { pow: powProof } : {}),
          signals,
        }
      : {
          ...evaluated,
          verified: false,
          humanityScore: Math.min(evaluated.humanityScore, 34.2),
          failureReason: rejectionReason ?? evaluated.failureReason ?? "Verification failed.",
          verifiedAt,
          ...(powProof !== undefined ? { pow: powProof } : {}),
          signals,
        };

    this.session.setLastResult(result);
    this.antiBot.recordOutcome(result.verified, this.antiBotConfig);
    this.expired = false;
    this.formBlockedNotice = false;
    this.analysisProgress = 100;

    if (this.showResultScreen) {
      this.phase = "result";
    } else {
      this.phase = "idle";
      this.modalOpen = false;
    }

    if (result.verified) {
      this.scheduleExpiry();
      this.clearCooldownTimer();
    } else if (this.antiBot.getCooldownRemainingMs() > 0) {
      this.startCooldownTicker();
    }

    this.syncHiddenInput();
    this.render();

    this.resolvePendingVerifications(result);
    this.dispatchResultEvents(result);

    if (result.verified) {
      this.onComplete?.(result);
    } else {
      this.onFailure?.(result);
    }
  }

  private scheduleExpiry(overrideMs?: number): void {
    this.clearExpiryTimer();
    const ttl = overrideMs !== undefined ? overrideMs : this.tokenTtlMs;
    if (!Number.isFinite(ttl) || ttl <= 0) {
      return;
    }
    this.expiryTimer = setTimeout(() => {
      this.handleExpire();
    }, ttl);
  }

  private handleExpire(): void {
    if (this.destroyed || this.expired || this.session.getLastResult()?.verified !== true) {
      return;
    }

    this.clearExpiryTimer();
    this.expired = true;
    if (this.phase === "result") {
      this.phase = "idle";
      this.modalOpen = false;
    }
    this.syncHiddenInput();
    this.render();

    if (typeof CustomEvent !== "undefined") {
      this.containerEl.dispatchEvent(new CustomEvent("humancaptcha:expired", { bubbles: true }));
    }
    this.onExpire?.();
  }

  private startCooldownTicker(): void {
    if (this.cooldownTimer !== null) {
      return;
    }
    this.cooldownTimer = setInterval(() => {
      if (this.destroyed) {
        this.clearCooldownTimer();
        return;
      }
      if (this.antiBot.getCooldownRemainingMs() <= 0) {
        this.clearCooldownTimer();
      }
      this.render();
    }, 500);
  }

  private clearCooldownTimer(): void {
    if (this.cooldownTimer !== null) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimer !== null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }

  private clearChallengeTimers(): void {
    for (const timer of this.activeTimers) {
      clearTimeout(timer);
    }
    this.activeTimers = [];
    if (this.powAbortController) {
      this.powAbortController.abort();
      this.powAbortController = null;
    }
    if (this.networkAbortController) {
      this.networkAbortController.abort();
      this.networkAbortController = null;
    }
  }

  private resolvePendingVerifications(result: HumanCaptchaResult | null): void {
    if (this.pendingVerifyResolvers.length === 0) {
      return;
    }
    const resolvers = this.pendingVerifyResolvers;
    this.pendingVerifyResolvers = [];
    for (const resolve of resolvers) {
      resolve(result);
    }
  }

  private dispatchResultEvents(result: HumanCaptchaResult): void {
    if (typeof CustomEvent === "undefined") {
      return;
    }
    const specificEvent = result.verified ? "humancaptcha:complete" : "humancaptcha:failure";
    this.containerEl.dispatchEvent(
      new CustomEvent(specificEvent, { detail: result, bubbles: true }),
    );
    this.containerEl.dispatchEvent(
      new CustomEvent("humancaptcha:result", { detail: result, bubbles: true }),
    );
  }

  private syncHiddenInput(): void {
    if (!this.hiddenInput) {
      return;
    }
    const token = this.getToken();
    this.hiddenInput.value = token ?? "";
    if (token) {
      this.hiddenInput.dataset["hcToken"] = token;
    } else {
      delete this.hiddenInput.dataset["hcToken"];
    }
  }

  private detachColorSchemeListener(): void {
    if (this.mediaQuery) {
      if (typeof this.mediaQuery.removeEventListener === "function") {
        this.mediaQuery.removeEventListener("change", this.handleColorSchemeChange);
      }
      this.mediaQuery = null;
    }
  }

  private syncColorSchemeListener(): void {
    if (
      this.theme === "auto" &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function"
    ) {
      if (!this.mediaQuery) {
        const mq = window.matchMedia("(prefers-color-scheme: dark)");
        if (typeof mq.addEventListener === "function") {
          mq.addEventListener("change", this.handleColorSchemeChange);
        }
        this.mediaQuery = mq;
      }
      return;
    }

    this.detachColorSchemeListener();
  }

  private resolveTheme(): ResolvedTheme {
    if (this.theme === "light" || this.theme === "dark") {
      return this.theme;
    }
    return this.mediaQuery?.matches ? "dark" : "light";
  }

  private render(): void {
    const currentQuestion = this.session.getCurrentQuestion();
    const selectedOptionId = this.session.getSelectedOptionId();
    const cooldownSeconds = Math.ceil(this.antiBot.getCooldownRemainingMs() / 1000);

    const viewState: WidgetViewState = {
      phase: this.phase,
      theme: this.resolveTheme(),
      accentColor: this.accentColor,
      mode: this.mode,
      size: this.size,
      buttonStyle: this.buttonStyle,
      label: this.label,
      radius: this.radius,
      backdropBlur: this.backdropBlur,
      showResultScreen: this.showResultScreen,
      showTraits: this.showTraits,
      modalOpen: this.modalOpen,
      starting: this.starting,
      submitting: this.submitting,
      connectionError: this.connectionError,
      expired: this.expired,
      formBlockedNotice: this.formBlockedNotice,
      cooldownSeconds,
      ...(this.tabIndex !== undefined ? { tabIndex: this.tabIndex } : {}),
      holdDurationMs:
        this.activeImpossibleFinale === "rigged-hold"
          ? RIGGED_HOLD_DURATION_MS
          : DEFAULT_HOLD_DURATION_MS,
      holdEarlyRelease: this.holdEarlyRelease,
      isRiggedHold: this.activeImpossibleFinale === "rigged-hold",
      aiAgentBait: this.aiAgentBait,
      aiAgentLocked: this.aiAgentLocked,
      activeImpossibleFinale: this.activeImpossibleFinale,
      sliderTarget: this.sliderTarget,
      sliderValue: this.sliderValue,
      selectedGridTiles: Array.from(this.selectedGridTiles),
      difficulty: this.session.getDifficulty(),
      questionIndex: this.session.getCurrentIndex(),
      totalQuestions: this.session.getTotalQuestions(),
      canGoPrev: this.session.canGoPrev(),
      canGoNext: this.session.canGoNext(),
      isLastQuestion: this.session.isLastQuestion(),
      analysisSteps: this.analysisSteps,
      analysisActiveStep: this.analysisActiveStep,
      analysisProgress: this.analysisProgress,
      result: this.expired ? null : this.session.getLastResult(),
      ...(currentQuestion !== undefined ? { question: currentQuestion } : {}),
      ...(selectedOptionId !== undefined ? { selectedOptionId } : {}),
    };

    this.widget.render(viewState);
  }
}
