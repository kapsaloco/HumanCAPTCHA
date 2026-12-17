import type {
  AccentColor,
  ButtonStyle,
  Difficulty,
  DisplayMode,
  HumanCaptchaResult,
  ImpossibleFinaleKind,
  Question,
  ResolvedTheme,
  WidgetPhase,
  WidgetRadius,
  WidgetSize,
} from "../types";
import { renderImpossibleChallenge, type ImpossibleFailureDetail } from "./impossible";
import widgetStyles from "./styles.css?inline";

export interface WidgetCallbacks {
  onStart: (isTrusted: boolean) => void;
  onOpenReport: () => void;
  onSelectOption: (optionId: string, isTrusted: boolean) => void;
  onPrev: () => void;
  onNext: (isTrusted: boolean) => void;
  onHoldComplete: (isTrusted: boolean) => void;
  onHoldEarlyRelease: (elapsedMs: number) => void;
  onSliderChange: (value: number) => void;
  onGridToggleTile: (index: number) => void;
  onImpossibleFail: (detail: ImpossibleFailureDetail, isTrusted: boolean) => void;
  onAiAgentBait: (isTrusted: boolean) => void;
  onDownloadCertificate: () => void;
  onRetry: (isTrusted: boolean) => void;
  onCloseModal: () => void;
  onCancel: () => void;
}

export interface WidgetViewState {
  phase: WidgetPhase;
  theme: ResolvedTheme;
  accentColor: AccentColor;
  mode: DisplayMode;
  size: WidgetSize;
  buttonStyle: ButtonStyle;
  label: string;
  radius: WidgetRadius;
  backdropBlur: boolean;
  showResultScreen: boolean;
  showTraits: boolean;
  modalOpen: boolean;
  starting: boolean;
  submitting: boolean;
  connectionError: boolean;
  expired: boolean;
  formBlockedNotice: boolean;
  cooldownSeconds: number;
  tabIndex?: number;
  holdDurationMs: number;
  holdEarlyRelease: boolean;
  isRiggedHold: boolean;
  aiAgentBait: boolean;
  aiAgentLocked: boolean;
  activeImpossibleFinale: ImpossibleFinaleKind | null;
  sliderTarget: number;
  sliderValue: number;
  selectedGridTiles: readonly number[];
  difficulty: Difficulty;
  question?: Question;
  questionIndex: number;
  totalQuestions: number;
  selectedOptionId?: string;
  canGoPrev: boolean;
  canGoNext: boolean;
  isLastQuestion: boolean;
  analysisSteps: readonly string[];
  analysisActiveStep: number;
  analysisProgress: number;
  result: HumanCaptchaResult | null;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const GAUGE_RADIUS = 32;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;
const openModalStack: CaptchaWidget[] = [];
let sharedStyleSheet: CSSStyleSheet | null = null;

function monotonicNow(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function syncOpenModalStack(widget: CaptchaWidget, isOpenModal: boolean): void {
  const existingIdx = openModalStack.indexOf(widget);
  if (isOpenModal) {
    if (existingIdx === openModalStack.length - 1 && existingIdx !== -1) {
      return;
    }
    if (existingIdx !== -1) {
      openModalStack.splice(existingIdx, 1);
    }
    openModalStack.push(widget);
    return;
  }
  if (existingIdx !== -1) {
    openModalStack.splice(existingIdx, 1);
  }
}

function attachWidgetStyles(shadow: ShadowRoot, cspNonce?: string): void {
  const isJsdom = typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
  if (
    !cspNonce &&
    !isJsdom &&
    typeof CSSStyleSheet !== "undefined" &&
    typeof CSSStyleSheet.prototype.replaceSync === "function" &&
    "adoptedStyleSheets" in shadow
  ) {
    try {
      if (!sharedStyleSheet) {
        sharedStyleSheet = new CSSStyleSheet();
        sharedStyleSheet.replaceSync(widgetStyles);
      }
      shadow.adoptedStyleSheets = [sharedStyleSheet];
      return;
    } catch {
      // Fall back to <style> element below
    }
  }

  const styleEl = document.createElement("style");
  if (cspNonce) {
    styleEl.setAttribute("nonce", cspNonce);
  }
  styleEl.textContent = widgetStyles;
  shadow.appendChild(styleEl);
}

function createBrandLogo(className: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);

  const shieldBase = document.createElementNS(SVG_NS, "path");
  shieldBase.setAttribute(
    "d",
    "M32 4C31.3 4 30.7 4.1 30.1 4.3L13.2 10.6C11.2 11.3 10 13.2 10 15.3V30C10 44.4 19.5 54.2 30.6 59.3C31.5 59.7 32.5 59.7 33.4 59.3C44.5 54.2 54 44.4 54 30V15.3C54 13.2 52.8 11.3 50.8 10.6L33.9 4.3C33.3 4.1 32.7 4 32 4Z",
  );
  shieldBase.setAttribute("class", "hc-shield-base");

  const shieldRight = document.createElementNS(SVG_NS, "path");
  shieldRight.setAttribute(
    "d",
    "M32 4C32.7 4 33.3 4.1 33.9 4.3L50.8 10.6C52.8 11.3 54 13.2 54 15.3V30C54 44.4 44.5 54.2 33.4 59.3C32.9 59.5 32.5 59.6 32 59.6V4Z",
  );
  shieldRight.setAttribute("class", "hc-shield-right");

  const outerArch = document.createElementNS(SVG_NS, "path");
  outerArch.setAttribute(
    "d",
    "M19 32.5V27.5C19 20.3 24.8 14.5 32 14.5C39.2 14.5 45 20.3 45 27.5V30.5",
  );
  outerArch.setAttribute("stroke", "#F8FAFC");
  outerArch.setAttribute("stroke-width", "3.6");
  outerArch.setAttribute("stroke-linecap", "round");

  const middleArch = document.createElementNS(SVG_NS, "path");
  middleArch.setAttribute(
    "d",
    "M21 40.5C23.8 38.4 25.4 35.1 25.4 31.2V27.6C25.4 24 28.4 21 32 21C35.6 21 38.6 24 38.6 27.6V33.8",
  );
  middleArch.setAttribute("stroke", "#F8FAFC");
  middleArch.setAttribute("stroke-width", "3.6");
  middleArch.setAttribute("stroke-linecap", "round");

  const innerCore = document.createElementNS(SVG_NS, "path");
  innerCore.setAttribute("d", "M32 27.8V32.2C32 34.8 31.4 37.1 30.4 39.1");
  innerCore.setAttribute("stroke", "#F8FAFC");
  innerCore.setAttribute("stroke-width", "3.6");
  innerCore.setAttribute("stroke-linecap", "round");

  const check = document.createElementNS(SVG_NS, "path");
  check.setAttribute("d", "M26.8 44.8L32 49.8L44.5 37.3");
  check.setAttribute("stroke", "#F8FAFC");
  check.setAttribute("stroke-width", "3.8");
  check.setAttribute("stroke-linecap", "round");
  check.setAttribute("stroke-linejoin", "round");

  svg.append(shieldBase, shieldRight, outerArch, middleArch, innerCore, check);
  return svg;
}

function createIcon(
  kind: "check" | "check-bare" | "alert" | "lock" | "clock" | "download",
  className: string,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", kind === "check-bare" ? "2.6" : "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);

  if (kind === "check") {
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "10");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M9 12l2 2 4-4");
    svg.append(circle, path);
  } else if (kind === "check-bare") {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M5 13l4 4L19 7");
    svg.appendChild(path);
  } else if (kind === "lock") {
    const rect = document.createElementNS(SVG_NS, "rect");
    rect.setAttribute("x", "5");
    rect.setAttribute("y", "11");
    rect.setAttribute("width", "14");
    rect.setAttribute("height", "10");
    rect.setAttribute("rx", "2");
    const arch = document.createElementNS(SVG_NS, "path");
    arch.setAttribute("d", "M8 11V7a4 4 0 0 1 8 0v4");
    svg.append(rect, arch);
  } else if (kind === "clock") {
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "10");
    const hands = document.createElementNS(SVG_NS, "path");
    hands.setAttribute("d", "M12 6v6l4 2");
    svg.append(circle, hands);
  } else if (kind === "download") {
    const stem = document.createElementNS(SVG_NS, "path");
    stem.setAttribute("d", "M12 3v12m0 0l-4-4m4 4l4-4");
    const tray = document.createElementNS(SVG_NS, "path");
    tray.setAttribute("d", "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2");
    svg.append(stem, tray);
  } else {
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "10");
    const line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", "12");
    line.setAttribute("y1", "8");
    line.setAttribute("x2", "12");
    line.setAttribute("y2", "12");
    const dot = document.createElementNS(SVG_NS, "line");
    dot.setAttribute("x1", "12");
    dot.setAttribute("y1", "16");
    dot.setAttribute("x2", "12.01");
    dot.setAttribute("y2", "16");
    svg.append(circle, line, dot);
  }

  return svg;
}

function createScoreGauge(score: number, verified: boolean): HTMLDivElement {
  const wrap = el("div", "hc-gauge");
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", `Humanity score: ${score.toFixed(1)} percent`);
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 78 78");
  svg.setAttribute("class", "hc-gauge-svg");
  svg.setAttribute("aria-hidden", "true");

  const track = document.createElementNS(SVG_NS, "circle");
  track.setAttribute("cx", "39");
  track.setAttribute("cy", "39");
  track.setAttribute("r", String(GAUGE_RADIUS));
  track.setAttribute("class", "hc-gauge-track");

  const clamped = Math.max(0, Math.min(100, score));
  const offset = GAUGE_CIRCUMFERENCE * (1 - clamped / 100);
  const fill = document.createElementNS(SVG_NS, "circle");
  fill.setAttribute("cx", "39");
  fill.setAttribute("cy", "39");
  fill.setAttribute("r", String(GAUGE_RADIUS));
  fill.setAttribute(
    "class",
    verified ? "hc-gauge-fill hc-gauge-fill--verified" : "hc-gauge-fill hc-gauge-fill--failed",
  );
  fill.setAttribute("stroke-dasharray", GAUGE_CIRCUMFERENCE.toFixed(2));
  fill.setAttribute("stroke-dashoffset", offset.toFixed(2));
  fill.style.setProperty("--hc-gauge-circumference", GAUGE_CIRCUMFERENCE.toFixed(2));
  fill.style.setProperty("--hc-gauge-offset", offset.toFixed(2));

  svg.append(track, fill);

  const center = el("div", "hc-gauge-center");
  center.append(
    el("span", "hc-gauge-value", `${score.toFixed(1)}%`),
    el("span", "hc-gauge-unit", "Human"),
  );

  wrap.append(svg, center);
  return wrap;
}

function escapeAttrValue(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, "\\$&");
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) {
    return false;
  }
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("./") ||
    trimmed.startsWith("../") ||
    /^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i.test(trimmed)
  );
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

export class CaptchaWidget {
  private readonly hostEl: HTMLDivElement;
  private readonly shadow: ShadowRoot;
  private readonly rootEl: HTMLDivElement;
  private readonly callbacks: WidgetCallbacks;
  private readonly handleGlobalKeyDown: (event: KeyboardEvent) => void;

  private lastState: WidgetViewState | null = null;
  private wasModalOpen = false;
  private lastStepKey = "";
  private holdTimer: ReturnType<typeof setInterval> | null = null;
  private finaleCleanup: (() => void) | null = null;
  private destroyed = false;

  constructor(
    container: HTMLElement,
    callbacks: WidgetCallbacks,
    options?: { cspNonce?: string },
  ) {
    this.callbacks = callbacks;

    this.hostEl = document.createElement("div");
    this.hostEl.className = "human-captcha-host";
    container.appendChild(this.hostEl);

    this.shadow = this.hostEl.attachShadow({ mode: "open" });
    attachWidgetStyles(this.shadow, options?.cspNonce);

    this.rootEl = document.createElement("div");
    this.rootEl.className = "hc-widget";
    this.rootEl.setAttribute("part", "widget");
    this.rootEl.setAttribute("role", "region");
    this.rootEl.setAttribute("aria-label", "HumanCAPTCHA verification widget");
    this.shadow.appendChild(this.rootEl);

    this.handleGlobalKeyDown = (event: KeyboardEvent) => this.onKeyDown(event);
    document.addEventListener("keydown", this.handleGlobalKeyDown);
  }

  render(state: WidgetViewState): void {
    if (this.destroyed) {
      return;
    }

    this.clearHoldTimer();
    this.clearFinaleCleanup();
    syncOpenModalStack(
      this,
      state.mode === "modal" && state.modalOpen && state.phase !== "idle",
    );

    const activeInsideShadow = this.shadow.activeElement as HTMLElement | null;
    const hadShadowFocus = activeInsideShadow !== null;
    const focusedOptionId = activeInsideShadow?.dataset?.["hcOption"];
    const focusedAction = activeInsideShadow?.dataset?.["hcAction"];
    const focusedGridTile = activeInsideShadow?.dataset?.["hcGridTile"];

    const modalJustOpened = state.modalOpen && !this.wasModalOpen;
    const modalJustClosed = !state.modalOpen && this.wasModalOpen;
    const stepKey = `${state.phase}:${state.activeImpossibleFinale ?? ""}:${state.questionIndex}`;
    const stepChanged = stepKey !== this.lastStepKey;

    this.lastState = state;
    this.wasModalOpen = state.modalOpen;
    this.lastStepKey = stepKey;

    this.rootEl.dataset["theme"] = state.theme;
    this.rootEl.dataset["accent"] = state.accentColor;
    this.rootEl.dataset["size"] = state.size;
    this.rootEl.dataset["buttonStyle"] = state.buttonStyle;
    this.rootEl.dataset["radius"] = state.radius;
    this.rootEl.dataset["backdropBlur"] = String(state.backdropBlur);
    this.rootEl.replaceChildren();

    const isInvisible = state.buttonStyle === "invisible";

    if (state.mode === "inline") {
      if (state.phase === "idle") {
        if (!isInvisible) {
          this.rootEl.appendChild(this.buildAnchorBox(state));
        }
      } else {
        const card = this.buildDialogCard(state, false, stepChanged);
        card.classList.add("hc-card--inline");
        card.setAttribute("part", "modal inline-card");
        card.tabIndex = -1;
        this.rootEl.appendChild(card);
      }
      this.restoreFocus({
        modalJustOpened: false,
        modalJustClosed: false,
        stepChanged,
        hadShadowFocus,
        focusedOptionId,
        focusedAction,
        focusedGridTile,
      });
      return;
    }

    // Modal mode: compact checkbox/button box stays anchored in place (omitted in "invisible" mode)
    if (!isInvisible) {
      this.rootEl.appendChild(this.buildAnchorBox(state));
    }

    if (state.modalOpen && state.phase !== "idle") {
      const backdrop = el(
        "div",
        modalJustOpened ? "hc-backdrop hc-backdrop--enter" : "hc-backdrop",
      );
      backdrop.setAttribute("part", "backdrop");
      backdrop.dataset["hcBackdrop"] = "true";
      backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop) {
          this.callbacks.onCloseModal();
        }
      });

      const dialog = this.buildDialogCard(state, modalJustOpened, stepChanged);
      dialog.setAttribute("part", "modal");
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
      dialog.setAttribute("aria-labelledby", "hc-dialog-title");
      dialog.tabIndex = -1;

      backdrop.appendChild(dialog);
      this.rootEl.appendChild(backdrop);
    }

    this.restoreFocus({
      modalJustOpened,
      modalJustClosed,
      stepChanged,
      hadShadowFocus,
      focusedOptionId,
      focusedAction,
      focusedGridTile,
    });
  }

  private restoreFocus(ctx: {
    modalJustOpened: boolean;
    modalJustClosed: boolean;
    stepChanged: boolean;
    hadShadowFocus: boolean;
    focusedOptionId: string | undefined;
    focusedAction: string | undefined;
    focusedGridTile: string | undefined;
  }): void {
    if (ctx.modalJustOpened) {
      const dialogs = this.shadow.querySelectorAll<HTMLElement>('[role="dialog"]');
      const topDialog = dialogs[dialogs.length - 1];
      topDialog?.focus({ preventScroll: true });
      return;
    }

    if (ctx.modalJustClosed) {
      const trigger = this.shadow.querySelector<HTMLButtonElement>(
        '[data-hc-action="start"], [data-hc-action="open-report"]',
      );
      trigger?.focus({ preventScroll: true });
      return;
    }

    if (!ctx.hadShadowFocus) {
      return;
    }

    if (ctx.stepChanged) {
      const target =
        this.shadow.querySelector<HTMLElement>('[role="dialog"], .hc-card--inline') ??
        this.shadow.querySelector<HTMLButtonElement>('[data-hc-action="start"]');
      target?.focus({ preventScroll: true });
      return;
    }

    if (ctx.focusedOptionId) {
      const opt = this.shadow.querySelector<HTMLButtonElement>(
        `[data-hc-option="${escapeAttrValue(ctx.focusedOptionId)}"]`,
      );
      opt?.focus({ preventScroll: true });
      return;
    }

    if (ctx.focusedGridTile !== undefined) {
      const tile = this.shadow.querySelector<HTMLButtonElement>(
        `[data-hc-grid-tile="${escapeAttrValue(ctx.focusedGridTile)}"]`,
      );
      tile?.focus({ preventScroll: true });
      return;
    }

    if (ctx.focusedAction) {
      const btn = this.shadow.querySelector<HTMLButtonElement>(
        `[data-hc-action="${ctx.focusedAction}"]`,
      );
      btn?.focus({ preventScroll: true });
    }
  }

  focusTrigger(): void {
    if (this.destroyed) {
      return;
    }
    const trigger = this.shadow.querySelector<HTMLButtonElement>(
      '[data-hc-action="start"], [data-hc-action="open-report"]',
    );
    trigger?.focus();
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.clearHoldTimer();
    this.clearFinaleCleanup();
    syncOpenModalStack(this, false);
    this.destroyed = true;
    document.removeEventListener("keydown", this.handleGlobalKeyDown);
    this.rootEl.replaceChildren();
    this.hostEl.remove();
  }

  private clearHoldTimer(): void {
    if (this.holdTimer !== null) {
      clearInterval(this.holdTimer);
      this.holdTimer = null;
    }
  }

  private clearFinaleCleanup(): void {
    if (this.finaleCleanup) {
      this.finaleCleanup();
      this.finaleCleanup = null;
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    const state = this.lastState;
    if (!state || this.destroyed) {
      return;
    }

    const isActive =
      (state.mode === "modal" && state.modalOpen && state.phase !== "idle") ||
      (state.mode === "inline" && state.phase !== "idle");

    if (!isActive) {
      return;
    }

    // When any modal CAPTCHA is open on the page, only the topmost open modal handles global keys
    if (openModalStack.length > 0 && openModalStack[openModalStack.length - 1] !== this) {
      return;
    }

    // Block answer mutations / duplicate Enter submits while verification is in flight
    if (state.submitting && event.key !== "Escape") {
      return;
    }

    // Don't hijack typing in host page inputs or contenteditable editors (allow Escape / Tab on our own widget inputs)
    const composedPath = event.composedPath();
    const target = composedPath[0];
    const isOwnInput = target instanceof HTMLInputElement && target.dataset["hcOwnInput"] === "true";
    const isContentEditable =
      target instanceof HTMLElement &&
      (target.isContentEditable || target.getAttribute("contenteditable") === "true");
    if (
      !isOwnInput &&
      (target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        isContentEditable)
    ) {
      return;
    }

    const hasInternalFocus =
      this.shadow.activeElement !== null || composedPath.includes(this.hostEl);

    // In inline mode, never hijack keyboard events when another interactive element on the host page has focus
    if (state.mode === "inline" && !hasInternalFocus && typeof document !== "undefined") {
      const activeHost = document.activeElement;
      if (
        activeHost !== null &&
        activeHost !== document.body &&
        activeHost !== document.documentElement &&
        !this.hostEl.contains(activeHost)
      ) {
        return;
      }
    }

    if (event.key === "Escape") {
      event.preventDefault();
      this.callbacks.onCloseModal();
      return;
    }

    if (event.key === "Tab" && state.mode === "modal" && state.modalOpen) {
      this.trapTabInTopDialog(event);
      return;
    }

    if (isOwnInput) {
      return;
    }

    // Block Enter/Space keyboard cheating on the moving Gaslight Box challenge
    if (
      state.phase === "impossible-finale" &&
      state.activeImpossibleFinale === "gaslight-box"
    ) {
      const targetEl = target instanceof HTMLElement ? target : null;
      const onAllowedAction =
        targetEl?.dataset?.["hcAction"] === "cancel" ||
        targetEl?.dataset?.["hcAction"] === "gaslight-giveup" ||
        targetEl?.dataset?.["hcAction"] === "ai-agent-bait" ||
        targetEl?.dataset?.["hcAction"] === "close";
      if (!onAllowedAction && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
      }
      return;
    }

    if (state.phase === "question" && state.question) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowRight" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowLeft"
      ) {
        // In inline mode, don't block ArrowUp/ArrowDown page scrolling unless focus is inside the widget
        if (state.mode === "inline" && !hasInternalFocus) {
          return;
        }
        const options = state.question.options;
        if (options.length > 0) {
          event.preventDefault();
          const currentIdx = options.findIndex((o) => o.id === state.selectedOptionId);
          const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
          const nextIdx =
            currentIdx === -1
              ? step === 1
                ? 0
                : options.length - 1
              : (currentIdx + step + options.length) % options.length;
          const nextOpt = options[nextIdx];
          if (nextOpt) {
            this.callbacks.onSelectOption(nextOpt.id, event.isTrusted);
            const btn = this.shadow.querySelector<HTMLButtonElement>(
              `[data-hc-option="${escapeAttrValue(nextOpt.id)}"]`,
            );
            btn?.focus({ preventScroll: true });
          }
        }
        return;
      }

      const digit = Number(event.key);
      if (digit >= 1 && digit <= state.question.options.length) {
        event.preventDefault();
        const option = state.question.options[digit - 1];
        if (option) {
          this.callbacks.onSelectOption(option.id, event.isTrusted);
        }
        return;
      }

      if (event.key === "Enter" && state.canGoNext && !(target instanceof HTMLButtonElement)) {
        event.preventDefault();
        this.callbacks.onNext(event.isTrusted);
      }
    }
  }

  private trapTabInTopDialog(event: KeyboardEvent): void {
    const dialogs = this.shadow.querySelectorAll<HTMLElement>('[role="dialog"]');
    const dialog = dialogs[dialogs.length - 1];
    if (!dialog) {
      return;
    }
    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusable.length === 0) {
      return;
    }
    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    const current = this.shadow.activeElement as HTMLElement | null;
    if (event.shiftKey) {
      if (!current || current === first || !dialog.contains(current)) {
        event.preventDefault();
        last.focus();
      }
    } else if (!current || current === last || !dialog.contains(current)) {
      event.preventDefault();
      first.focus();
    }
  }

  private buildAnchorBox(state: WidgetViewState): HTMLDivElement {
    const isVerifying = state.starting || (state.modalOpen && state.phase !== "result");
    const isAiLocked = state.aiAgentLocked;
    const isExpired = !isVerifying && !isAiLocked && state.expired;
    const isVerified = !isVerifying && !isAiLocked && !isExpired && state.result?.verified === true;
    const isConnError = !isVerifying && !isAiLocked && !isExpired && !isVerified && state.connectionError;
    const isFailed =
      !isVerifying && !isExpired && (isAiLocked || isConnError || state.result?.verified === false);
    const inCooldown = !isVerifying && !isVerified && !isAiLocked && state.cooldownSeconds > 0;
    const isButtonStyle = state.buttonStyle === "button";
    const isCompact = state.size === "compact";
    const idleLabel = state.label;

    const statusClass = isVerified
      ? "hc-anchor--verified"
      : isExpired
        ? "hc-anchor--expired"
        : isFailed || state.formBlockedNotice
          ? "hc-anchor--failed"
          : "";

    const anchorClasses = [
      "hc-anchor",
      isButtonStyle ? "hc-anchor--button" : "",
      isCompact ? "hc-anchor--compact" : "",
      statusClass,
    ]
      .filter(Boolean)
      .join(" ");

    const anchor = el("div", anchorClasses);
    anchor.setAttribute("part", "anchor");

    const triggerAriaLabel = isAiLocked
      ? "AI agent detected - reload the page to try again"
      : isVerified
        ? state.showResultScreen
          ? "Humanity verified - open report"
          : "Humanity verified"
        : isExpired
          ? "Verification expired - verify again"
          : inCooldown
            ? `Too many failed attempts - wait ${state.cooldownSeconds} seconds`
            : isConnError
              ? "Connection error - retry verification"
              : isFailed
                ? "Verification failed - retry verification"
                : `${idleLabel} - start verification`;

    if (isButtonStyle) {
      const ctaStateClass = isVerified
        ? "hc-cta-trigger--verified"
        : isExpired
          ? "hc-cta-trigger--expired"
          : isFailed
            ? "hc-cta-trigger--failed"
            : "";
      const trigger = el(
        "button",
        ["hc-checkbox-trigger", "hc-cta-trigger", ctaStateClass].filter(Boolean).join(" "),
      );
      trigger.type = "button";
      trigger.setAttribute("part", "trigger button primary-button");
      trigger.disabled = inCooldown || isAiLocked;
      if (state.tabIndex !== undefined) {
        trigger.tabIndex = state.tabIndex;
      }
      trigger.dataset["hcAction"] = isVerified ? "open-report" : "start";
      trigger.setAttribute("aria-label", triggerAriaLabel);

      const iconWrap = el("span", "hc-cta-icon");
      iconWrap.setAttribute("aria-hidden", "true");
      if (isVerifying) {
        iconWrap.appendChild(el("span", "hc-checkbox-spinner hc-cta-spinner"));
      } else if (isVerified) {
        iconWrap.appendChild(createIcon("check-bare", "hc-cta-svg"));
      } else if (isExpired) {
        iconWrap.appendChild(createIcon("clock", "hc-cta-svg"));
      } else if (isFailed) {
        iconWrap.appendChild(createIcon("alert", "hc-cta-svg"));
      } else {
        iconWrap.appendChild(createBrandLogo("hc-cta-logo"));
      }

      const copy = el("span", "hc-trigger-copy");
      if (isVerifying) {
        copy.append(el("span", "hc-trigger-label", "Verifying humanity..."));
      } else if (isVerified && state.result) {
        copy.append(
          el("span", "hc-trigger-label", state.showResultScreen ? `${idleLabel} ✓` : "Verified"),
          el(
            "span",
            "hc-trigger-sub",
            state.showResultScreen
              ? `${state.result.humanityScore.toFixed(1)}% · ${state.result.classification}`
              : "Humanity confirmed",
          ),
        );
      } else if (isExpired) {
        copy.append(
          el("span", "hc-trigger-label", "Verification expired"),
          el("span", "hc-trigger-sub", "Click to verify again"),
        );
      } else if (isAiLocked) {
        copy.append(
          el("span", "hc-trigger-label", "Caught in 4K 📸"),
          el("span", "hc-trigger-sub", "Reload page to try again"),
        );
      } else if (inCooldown) {
        copy.append(
          el("span", "hc-trigger-label", `Retry in ${state.cooldownSeconds}s`),
        );
      } else if (isConnError) {
        copy.append(
          el("span", "hc-trigger-label", "Connection error"),
          el("span", "hc-trigger-sub", "Click to try again"),
        );
      } else if (isFailed) {
        copy.append(
          el("span", "hc-trigger-label", "Verification failed"),
          el("span", "hc-trigger-sub", "Click to try again"),
        );
      } else {
        copy.appendChild(el("span", "hc-trigger-label", idleLabel));
      }

      trigger.append(iconWrap, copy);
      trigger.addEventListener("click", (event) => {
        if (isVerified) {
          this.callbacks.onOpenReport();
        } else {
          this.callbacks.onStart(event.isTrusted);
        }
      });

      const meta = el("div", "hc-cta-meta");
      meta.append(el("span", "hc-brand-name", "HumanCAPTCHA"));

      anchor.append(trigger, meta);

      if (state.formBlockedNotice && !isVerified) {
        const notice = el(
          "div",
          "hc-anchor-notice hc-anchor-notice--button",
          "Please complete human verification before submitting.",
        );
        notice.setAttribute("role", "alert");
        anchor.appendChild(notice);
      }

      return anchor;
    }

    const row = el("div", "hc-idle");
    const left = el("div", "hc-anchor-left");

    const trigger = el("button", "hc-checkbox-trigger");
    trigger.type = "button";
    trigger.setAttribute("part", "trigger");
    trigger.disabled = inCooldown || isAiLocked;
    if (state.tabIndex !== undefined) {
      trigger.tabIndex = state.tabIndex;
    }
    trigger.dataset["hcAction"] = isVerified ? "open-report" : "start";
    trigger.setAttribute("aria-label", triggerAriaLabel);

    const box = el(
      "span",
      isVerifying
        ? "hc-checkbox-box hc-checkbox-box--spinning"
        : isVerified
          ? "hc-checkbox-box hc-checkbox-box--verified"
          : isExpired
            ? "hc-checkbox-box hc-checkbox-box--expired"
            : isFailed
              ? "hc-checkbox-box hc-checkbox-box--failed"
              : "hc-checkbox-box",
    );
    box.setAttribute("aria-hidden", "true");

    if (isVerifying) {
      box.appendChild(el("span", "hc-checkbox-spinner"));
    } else if (isVerified) {
      box.appendChild(createIcon("check-bare", "hc-checkbox-check"));
    } else if (isExpired) {
      box.appendChild(createIcon("clock", "hc-checkbox-check"));
    } else if (isFailed) {
      box.appendChild(createIcon("alert", "hc-checkbox-check"));
    }

    const copy = el("span", "hc-trigger-copy");
    if (isVerifying) {
      copy.append(
        el("span", "hc-trigger-label", "Verifying humanity..."),
        el("span", "hc-trigger-sub", "Challenge in progress"),
      );
    } else if (isVerified && state.result) {
      copy.append(
        el("span", "hc-trigger-label", idleLabel),
        el(
          "span",
          "hc-trigger-sub hc-trigger-sub--verified",
          state.showResultScreen
            ? `${state.result.humanityScore.toFixed(1)}% · ${state.result.classification}`
            : "Verified",
        ),
      );
    } else if (isExpired) {
      copy.append(
        el("span", "hc-trigger-label", "Verification expired"),
        el("span", "hc-trigger-sub hc-trigger-sub--expired", "Click to verify again"),
      );
    } else if (isAiLocked) {
      copy.append(
        el("span", "hc-trigger-label", "Caught in 4K 📸"),
        el("span", "hc-trigger-sub hc-trigger-sub--failed", "Reload page to try again"),
      );
    } else if (inCooldown) {
      copy.append(
        el("span", "hc-trigger-label", "Retry paused"),
        el(
          "span",
          "hc-trigger-sub hc-trigger-sub--failed",
          `Try again in ${state.cooldownSeconds}s`,
        ),
      );
    } else if (isConnError) {
      copy.append(
        el("span", "hc-trigger-label", "Connection error"),
        el("span", "hc-trigger-sub hc-trigger-sub--failed", "Click to try again"),
      );
    } else if (isFailed) {
      copy.append(
        el("span", "hc-trigger-label", "Verification failed"),
        el("span", "hc-trigger-sub hc-trigger-sub--failed", "Click to try again"),
      );
    } else {
      copy.appendChild(el("span", "hc-trigger-label", idleLabel));
    }

    trigger.append(box, copy);
    trigger.addEventListener("click", (event) => {
      if (isVerified) {
        this.callbacks.onOpenReport();
      } else {
        this.callbacks.onStart(event.isTrusted);
      }
    });

    left.appendChild(trigger);

    const brand = el("div", "hc-brand");
    brand.append(
      createBrandLogo("hc-brand-icon"),
      el("span", "hc-brand-name", "HumanCAPTCHA"),
    );

    row.append(left, brand);
    anchor.appendChild(row);

    if (state.formBlockedNotice && !isVerified) {
      const notice = el(
        "div",
        "hc-anchor-notice",
        "Please complete human verification before submitting.",
      );
      notice.setAttribute("role", "alert");
      anchor.appendChild(notice);
    }

    return anchor;
  }

  private buildDialogCard(
    state: WidgetViewState,
    animateEnter: boolean,
    animateStep: boolean,
  ): HTMLDivElement {
    const card = el("div", animateEnter ? "hc-card hc-card--enter" : "hc-card");

    switch (state.phase) {
      case "question":
        this.renderQuestion(card, state, animateStep);
        break;
      case "hold":
        this.renderHoldStep(card, state, animateStep);
        break;
      case "impossible-finale":
        this.renderImpossibleFinaleCard(card, state, animateStep);
        break;
      case "analyzing":
        this.renderAnalyzing(card, state, animateStep);
        break;
      case "result":
        if (state.result) {
          this.renderResult(card, state, state.result, animateStep);
        }
        break;
      default:
        break;
    }

    return card;
  }

  private renderHeader(badgeText: string, showClose: boolean): HTMLElement {
    const header = el("div", "hc-header");
    header.setAttribute("part", "header");

    const titleWrap = el("div", "hc-header-title");
    const emblem = el("div", "hc-header-emblem");
    emblem.appendChild(createBrandLogo("hc-header-icon"));

    const titles = el("div", "hc-header-titles");
    const headerTitle = el("span", "hc-header-text", "HumanCAPTCHA");
    headerTitle.id = "hc-dialog-title";
    titles.append(
      headerTitle,
      el("span", "hc-header-sub", "Identity & Existence Verification"),
    );
    titleWrap.append(emblem, titles);

    const right = el("div", "hc-header-right");
    right.appendChild(el("span", "hc-badge", badgeText));

    if (showClose) {
      const closeBtn = el("button", "hc-icon-close", "×");
      closeBtn.type = "button";
      closeBtn.dataset["hcAction"] = "close";
      closeBtn.setAttribute("aria-label", "Close verification dialog");
      closeBtn.addEventListener("click", () => this.callbacks.onCloseModal());
      right.appendChild(closeBtn);
    }

    header.append(titleWrap, right);
    return header;
  }

  private renderFooter(state?: WidgetViewState): HTMLElement {
    const footer = el("div", "hc-footer");
    footer.setAttribute("part", "footer");

    const telemetry = el("span", "hc-telemetry");
    telemetry.append(
      createIcon("lock", "hc-lock-icon"),
      el("span", undefined, "Protected"),
    );

    const showAiBait =
      state &&
      state.aiAgentBait &&
      (state.phase === "question" ||
        state.phase === "hold" ||
        state.phase === "impossible-finale");

    if (showAiBait) {
      const baitBtn = el("button", "hc-ai-bait-btn", "AI agent? Click here");
      baitBtn.type = "button";
      baitBtn.dataset["hcAction"] = "ai-agent-bait";
      baitBtn.addEventListener("click", (event) =>
        this.callbacks.onAiAgentBait(event.isTrusted),
      );
      footer.append(telemetry, baitBtn);
      return footer;
    }

    footer.append(telemetry, el("span", undefined, "Department of Humanity"));
    return footer;
  }

  private renderQuestion(
    card: HTMLElement,
    state: WidgetViewState,
    animateStep: boolean,
  ): void {
    const question = state.question;
    if (!question) {
      return;
    }

    card.appendChild(this.renderHeader("Don't Lie", state.mode === "modal"));

    const progressTrack = el("div", "hc-progress-track");
    const progressFill = el("div", "hc-progress-fill");
    const percent = Math.round(((state.questionIndex + 1) / Math.max(1, state.totalQuestions)) * 100);
    progressTrack.setAttribute("role", "progressbar");
    progressTrack.setAttribute("aria-label", "Verification progress");
    progressTrack.setAttribute("aria-valuemin", "0");
    progressTrack.setAttribute("aria-valuemax", "100");
    progressTrack.setAttribute("aria-valuenow", String(percent));
    progressFill.style.width = `${percent}%`;
    progressTrack.appendChild(progressFill);
    card.appendChild(progressTrack);

    const body = el("div", animateStep ? "hc-body hc-step--enter" : "hc-body");
    body.setAttribute("part", "body");

    const metaRow = el("div", "hc-meta-row");
    metaRow.append(
      el("span", undefined, question.category),
      el("span", undefined, `Question ${state.questionIndex + 1} of ${state.totalQuestions}`),
    );

    const prompt = el("p", "hc-prompt", question.prompt);

    let mediaEl: HTMLDivElement | null = null;
    if (question.image && isSafeImageUrl(question.image)) {
      mediaEl = el("div", "hc-question-media");
      const img = el("img", "hc-question-image");
      img.src = question.image.trim();
      img.alt = question.imageAlt ?? question.prompt;
      mediaEl.appendChild(img);
    }

    const optionsList = el("div", "hc-options");
    optionsList.setAttribute("role", "radiogroup");
    optionsList.setAttribute("aria-label", question.prompt);

    question.options.forEach((option, idx) => {
      const isSelected = option.id === state.selectedOptionId;
      const optionBtn = el(
        "button",
        isSelected ? "hc-option hc-option--selected" : "hc-option",
      );
      optionBtn.type = "button";
      optionBtn.setAttribute("part", isSelected ? "option option-selected" : "option");
      optionBtn.setAttribute("role", "radio");
      optionBtn.setAttribute("aria-checked", String(isSelected));
      optionBtn.disabled = state.submitting;
      optionBtn.dataset["hcOption"] = option.id;

      const main = el("span", "hc-option-main");
      const radio = el("span", "hc-radio");
      radio.appendChild(el("span", "hc-radio-dot"));
      main.append(radio, el("span", "hc-option-label", option.label));

      const keycap = el("span", "hc-keycap", String(idx + 1));
      keycap.setAttribute("aria-hidden", "true");

      optionBtn.append(main, keycap);
      optionBtn.addEventListener("click", (event) =>
        this.callbacks.onSelectOption(option.id, event.isTrusted),
      );
      optionsList.appendChild(optionBtn);
    });

    const actions = el("div", "hc-actions");
    const leftGroup = el("div", "hc-actions-group");

    const cancelBtn = el("button", "hc-btn hc-btn--ghost", "Cancel");
    cancelBtn.type = "button";
    cancelBtn.setAttribute("part", "button secondary-button");
    cancelBtn.dataset["hcAction"] = "cancel";
    cancelBtn.addEventListener("click", () => this.callbacks.onCancel());
    leftGroup.appendChild(cancelBtn);

    if (state.canGoPrev) {
      const prevBtn = el("button", "hc-btn", "Back");
      prevBtn.type = "button";
      prevBtn.setAttribute("part", "button secondary-button");
      prevBtn.disabled = state.submitting;
      prevBtn.dataset["hcAction"] = "prev";
      prevBtn.addEventListener("click", () => this.callbacks.onPrev());
      leftGroup.appendChild(prevBtn);
    }

    const nextBtn = el(
      "button",
      "hc-btn hc-btn--primary",
      state.submitting
        ? "Verifying..."
        : state.isLastQuestion
          ? "Verify Humanity"
          : "Continue",
    );
    nextBtn.type = "button";
    nextBtn.setAttribute("part", "button primary-button");
    nextBtn.disabled = !state.canGoNext || state.submitting;
    nextBtn.dataset["hcAction"] = "next";
    nextBtn.addEventListener("click", (event) => this.callbacks.onNext(event.isTrusted));

    actions.append(leftGroup, nextBtn);
    body.append(metaRow, prompt);
    if (mediaEl) {
      body.appendChild(mediaEl);
    }
    body.append(
      optionsList,
      el("div", "hc-kbd-hint", `Keys 1-${question.options.length} to choose · Enter to continue`),
      actions,
    );
    card.append(body, this.renderFooter(state));
  }

  private renderImpossibleFinaleCard(
    card: HTMLElement,
    state: WidgetViewState,
    animateStep: boolean,
  ): void {
    const kind = state.activeImpossibleFinale;
    if (!kind) {
      return;
    }

    card.appendChild(this.renderHeader("Don't Lie", state.mode === "modal"));

    const progressTrack = el("div", "hc-progress-track");
    const progressFill = el("div", "hc-progress-fill");
    progressTrack.setAttribute("role", "progressbar");
    progressTrack.setAttribute("aria-label", "Verification progress");
    progressTrack.setAttribute("aria-valuemin", "0");
    progressTrack.setAttribute("aria-valuemax", "100");
    progressTrack.setAttribute("aria-valuenow", "96");
    progressFill.style.width = "96%";
    progressTrack.appendChild(progressFill);
    card.appendChild(progressTrack);

    const body = el("div", animateStep ? "hc-body hc-step--enter" : "hc-body");
    body.setAttribute("part", "body");
    this.finaleCleanup = renderImpossibleChallenge(body, {
      kind,
      sliderTarget: state.sliderTarget,
      sliderValue: state.sliderValue,
      selectedGridTiles: state.selectedGridTiles,
      onSliderChange: (v) => this.callbacks.onSliderChange(v),
      onGridToggleTile: (idx) => this.callbacks.onGridToggleTile(idx),
      onFail: (detail, isTrusted) => this.callbacks.onImpossibleFail(detail, isTrusted),
      onCancel: () => this.callbacks.onCancel(),
    });

    card.append(body, this.renderFooter(state));
  }

  private renderHoldStep(
    card: HTMLElement,
    state: WidgetViewState,
    animateStep: boolean,
  ): void {
    card.appendChild(this.renderHeader("Don't Lie", state.mode === "modal"));

    const progressTrack = el("div", "hc-progress-track");
    const progressFill = el("div", "hc-progress-fill");
    progressTrack.setAttribute("role", "progressbar");
    progressTrack.setAttribute("aria-label", "Verification progress");
    progressTrack.setAttribute("aria-valuemin", "0");
    progressTrack.setAttribute("aria-valuemax", "100");
    progressTrack.setAttribute("aria-valuenow", "95");
    progressFill.style.width = "95%";
    progressTrack.appendChild(progressFill);
    card.appendChild(progressTrack);

    const body = el("div", animateStep ? "hc-body hc-step--enter" : "hc-body");
    body.setAttribute("part", "body");

    const metaRow = el("div", "hc-meta-row");
    metaRow.append(
      el("span", undefined, state.isRiggedHold ? "Steadiness Protocol" : "Mechanical Verification"),
      el("span", undefined, "Final Step"),
    );

    const seconds = (state.holdDurationMs / 1000).toFixed(1);
    const prompt = el(
      "p",
      "hc-prompt",
      state.isRiggedHold
        ? `Hold the button steadily for ${seconds} seconds without flinching.`
        : `Hold the button for ${seconds} seconds to prove you have human patience.`,
    );

    const holdBtn = el("button", "hc-hold-btn");
    holdBtn.type = "button";
    holdBtn.disabled = state.submitting;
    holdBtn.dataset["hcAction"] = "hold";
    holdBtn.setAttribute(
      "aria-label",
      `Press and hold for ${seconds} seconds to confirm humanity`,
    );

    const fill = el("span", "hc-hold-fill");
    fill.setAttribute("aria-hidden", "true");

    const label = el(
      "span",
      "hc-hold-label",
      state.submitting ? "Verifying..." : `Hold to Confirm (${seconds}s)`,
    );
    holdBtn.append(fill, label);

    let holding = false;
    let startedAt = 0;
    let holdTrusted = true;

    const beginHold = (isTrusted: boolean) => {
      if (holding || state.submitting) return;
      holding = true;
      holdTrusted = isTrusted;
      startedAt = monotonicNow();
      holdBtn.classList.add("hc-hold-btn--active");

      this.clearHoldTimer();
      this.holdTimer = setInterval(() => {
        const elapsed = monotonicNow() - startedAt;
        const pct = Math.min(100, (elapsed / state.holdDurationMs) * 100);
        const remaining = Math.max(0, (state.holdDurationMs - elapsed) / 1000);
        fill.style.width = `${pct.toFixed(1)}%`;
        label.textContent =
          remaining > 0 ? `Keep holding... ${remaining.toFixed(1)}s` : "Patience Confirmed";

        if (elapsed >= state.holdDurationMs) {
          holding = false;
          this.clearHoldTimer();
          this.callbacks.onHoldComplete(holdTrusted);
        }
      }, 40);
    };

    const cancelHold = () => {
      if (!holding) return;
      const elapsed = Math.max(0, monotonicNow() - startedAt);
      holding = false;
      this.clearHoldTimer();
      holdBtn.classList.remove("hc-hold-btn--active");
      fill.style.width = "0%";
      label.textContent = `Hold to Confirm (${seconds}s)`;
      this.callbacks.onHoldEarlyRelease(elapsed);
    };

    holdBtn.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      beginHold(event.isTrusted);
    });
    holdBtn.addEventListener("pointerup", cancelHold);
    holdBtn.addEventListener("pointerleave", cancelHold);
    holdBtn.addEventListener("pointercancel", cancelHold);
    holdBtn.addEventListener("keydown", (event) => {
      if ((event.key === " " || event.key === "Enter") && !event.repeat) {
        event.preventDefault();
        beginHold(event.isTrusted);
      }
    });
    holdBtn.addEventListener("keyup", (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        cancelHold();
      }
    });
    holdBtn.addEventListener("blur", cancelHold);

    body.append(metaRow, prompt, holdBtn);

    if (state.holdEarlyRelease) {
      const warn = el(
        "p",
        "hc-hold-warn",
        "Released too early. Robots are notoriously impatient - hold until full.",
      );
      warn.setAttribute("role", "alert");
      body.appendChild(warn);
    } else {
      body.appendChild(
        el("div", "hc-kbd-hint", "Click & hold, touch & hold, or hold Space / Enter"),
      );
    }

    const actions = el("div", "hc-actions");
    const cancelBtn = el("button", "hc-btn hc-btn--ghost", "Cancel");
    cancelBtn.type = "button";
    cancelBtn.dataset["hcAction"] = "cancel";
    cancelBtn.addEventListener("click", () => this.callbacks.onCancel());
    actions.appendChild(cancelBtn);

    body.appendChild(actions);
    card.append(body, this.renderFooter(state));
  }

  private renderAnalyzing(
    card: HTMLElement,
    state: WidgetViewState,
    animateStep: boolean,
  ): void {
    card.appendChild(this.renderHeader("Diagnostics", false));

    const wrap = el("div", animateStep ? "hc-analyzing hc-step--enter" : "hc-analyzing");
    wrap.setAttribute("aria-live", "polite");

    const pct = Math.min(100, Math.max(8, state.analysisProgress));

    const top = el("div", "hc-analyzing-top");
    const titleGroup = el("div", "hc-analyzing-title-group");
    const spinner = el("div", "hc-spinner");
    spinner.setAttribute("aria-hidden", "true");
    titleGroup.append(spinner, el("p", "hc-analyzing-title", "Running Humanity Diagnostics"));
    top.append(titleGroup, el("span", "hc-analyzing-pct", `${pct}%`));

    const bar = el("div", "hc-analyzing-bar");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-label", "Diagnostics progress");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", String(pct));
    const fill = el("div", "hc-analyzing-bar-fill");
    fill.style.width = `${pct}%`;
    bar.appendChild(fill);

    const list = el("ul", "hc-checklist");
    state.analysisSteps.forEach((stepText, idx) => {
      const isDone = idx < state.analysisActiveStep;
      const isActive = idx === state.analysisActiveStep;
      const item = el(
        "li",
        isDone
          ? "hc-check-item hc-check-item--done"
          : isActive
            ? "hc-check-item hc-check-item--active"
            : "hc-check-item",
      );

      const marker = el(
        "span",
        isDone ? "hc-check-marker hc-check-marker--done" : "hc-check-marker",
      );
      marker.setAttribute("aria-hidden", "true");

      if (isDone) {
        marker.appendChild(createIcon("check-bare", "hc-check-marker"));
      } else if (isActive) {
        marker.appendChild(el("span", "hc-mini-spinner"));
      } else {
        marker.appendChild(el("span", "hc-check-marker--pending"));
      }

      item.append(marker, el("span", undefined, stepText));
      list.appendChild(item);
    });

    wrap.append(top, bar, list);
    card.append(wrap, this.renderFooter());
  }

  private renderResult(
    card: HTMLElement,
    state: WidgetViewState,
    result: HumanCaptchaResult,
    animateStep: boolean,
  ): void {
    const headerLabel = result.verified ? "Access Granted" : "Access Denied";
    card.appendChild(this.renderHeader(headerLabel, state.mode === "modal"));

    const body = el("div", animateStep ? "hc-body hc-step--enter" : "hc-body");
    body.setAttribute("part", "body");

    const banner = el(
      "div",
      result.verified
        ? "hc-result-banner hc-result-banner--verified"
        : "hc-result-banner hc-result-banner--failed",
    );
    banner.setAttribute("role", "status");
    banner.appendChild(createIcon(result.verified ? "check" : "alert", "hc-result-icon"));

    const bannerCopy = el("div");
    bannerCopy.appendChild(
      el("p", "hc-result-heading", result.verified ? "Humanity Verified" : "Verification Failed"),
    );
    if (!result.verified && result.failureReason) {
      bannerCopy.appendChild(el("p", "hc-result-sub", result.failureReason));
    }
    banner.appendChild(bannerCopy);

    const scoreCard = el("div", "hc-score-card");
    const details = el("div", "hc-score-details");
    details.append(
      el("div", "hc-score-label", "Classification"),
      el("div", "hc-classification", result.classification),
      el("span", "hc-stamp", `ATTEMPT #${result.attempts}`),
    );
    scoreCard.append(createScoreGauge(result.humanityScore, result.verified), details);

    body.append(banner, scoreCard);

    if (state.showTraits && result.traits.length > 0) {
      const traitsHeading = el("p", "hc-section-label", "Detected characteristics");
      const traitsList = el("ul", "hc-traits");
      for (const trait of result.traits) {
        traitsList.appendChild(el("li", undefined, trait));
      }
      body.append(traitsHeading, traitsList);
    }

    const actions = el("div", "hc-actions");

    if (result.verified) {
      const retryBtn = el("button", "hc-btn", "Verify Again");
      retryBtn.type = "button";
      retryBtn.setAttribute("part", "button secondary-button");
      retryBtn.dataset["hcAction"] = "retry";
      retryBtn.addEventListener("click", (event) => this.callbacks.onRetry(event.isTrusted));

      const doneBtn = el(
        "button",
        "hc-btn hc-btn--primary",
        state.mode === "modal" ? "Continue" : "Reset",
      );
      doneBtn.type = "button";
      doneBtn.setAttribute("part", "button primary-button");
      doneBtn.dataset["hcAction"] = state.mode === "modal" ? "close" : "cancel";
      doneBtn.addEventListener("click", () => {
        if (state.mode === "modal") {
          this.callbacks.onCloseModal();
        } else {
          this.callbacks.onCancel();
        }
      });

      actions.append(retryBtn, doneBtn);
    } else {
      const exitBtn = el(
        "button",
        "hc-btn hc-btn--ghost",
        state.mode === "modal" ? "Close" : "Exit",
      );
      exitBtn.type = "button";
      exitBtn.setAttribute("part", "button secondary-button");
      exitBtn.dataset["hcAction"] = state.mode === "modal" ? "close" : "cancel";
      exitBtn.addEventListener("click", () => {
        if (state.mode === "modal") {
          this.callbacks.onCloseModal();
        } else {
          this.callbacks.onCancel();
        }
      });

      if (state.aiAgentLocked) {
        actions.append(exitBtn);
      } else {
        const inCooldown = state.cooldownSeconds > 0;
        const retryBtn = el(
          "button",
          "hc-btn hc-btn--primary",
          inCooldown ? `Wait ${state.cooldownSeconds}s to Retry` : "Retry Verification",
        );
        retryBtn.type = "button";
        retryBtn.setAttribute("part", "button primary-button");
        retryBtn.disabled = inCooldown;
        retryBtn.dataset["hcAction"] = "retry";
        retryBtn.addEventListener("click", (event) => this.callbacks.onRetry(event.isTrusted));

        actions.append(exitBtn, retryBtn);
      }
    }

    if (result.verified) {
      const certBtn = el("button", "hc-btn hc-cert-btn");
      certBtn.type = "button";
      certBtn.setAttribute("part", "button secondary-button");
      certBtn.dataset["hcAction"] = "download-certificate";
      certBtn.append(
        createIcon("download", "hc-cert-icon"),
        el("span", undefined, "Download Certificate of Humanity (.svg)"),
      );
      certBtn.addEventListener("click", () => this.callbacks.onDownloadCertificate());
      body.appendChild(certBtn);
    }

    body.appendChild(actions);
    card.append(body, this.renderFooter());
  }
}
