import type { AntiBotOptions, VerificationSignals } from "../types";
import { DEFAULT_POW_DIFFICULTY } from "./pow";

function monotonicNow(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

export interface ResolvedAntiBotConfig {
  enabled: boolean;
  honeypot: boolean;
  minQuestionTimeMs: number;
  requireTrustedEvents: boolean;
  powDifficulty: number;
  maxFailuresBeforeCooldown: number;
  cooldownMs: number;
}

export function resolveAntiBotConfig(
  option: boolean | AntiBotOptions | undefined,
  analysisDurationMs: number,
): ResolvedAntiBotConfig {
  if (option === false) {
    return {
      enabled: false,
      honeypot: false,
      minQuestionTimeMs: 0,
      requireTrustedEvents: false,
      powDifficulty: 0,
      maxFailuresBeforeCooldown: 0,
      cooldownMs: 0,
    };
  }

  const opts: AntiBotOptions = typeof option === "object" && option !== null ? option : {};
  const isZeroDuration = analysisDurationMs <= 0;
  const hasWorker = typeof Worker !== "undefined";

  return {
    enabled: true,
    honeypot: opts.honeypot ?? true,
    minQuestionTimeMs:
      opts.minQuestionTimeMs !== undefined
        ? Math.max(0, Math.floor(opts.minQuestionTimeMs))
        : isZeroDuration
          ? 0
          : 280,
    requireTrustedEvents: opts.requireTrustedEvents ?? false,
    powDifficulty:
      opts.powDifficulty !== undefined
        ? Math.max(0, Math.min(6, Math.floor(opts.powDifficulty)))
        : !isZeroDuration && hasWorker
          ? DEFAULT_POW_DIFFICULTY
          : 0,
    maxFailuresBeforeCooldown:
      opts.maxFailuresBeforeCooldown !== undefined
        ? Math.max(0, Math.floor(opts.maxFailuresBeforeCooldown))
        : 3,
    cooldownMs:
      opts.cooldownMs !== undefined ? Math.max(0, Math.floor(opts.cooldownMs)) : 5000,
  };
}

export class AntiBotTracker {
  private attemptStartedAt = 0;
  private attemptStartedAtSet = false;
  private untrustedEvents = 0;
  private consecutiveFailures = 0;
  private cooldownUntil = 0;
  private honeypotInput: HTMLInputElement | null = null;

  mountHoneypot(container: HTMLElement): void {
    if (this.honeypotInput) {
      return;
    }

    const input = document.createElement("input");
    input.type = "text";
    input.name = "hc_hp_website";
    input.tabIndex = -1;
    input.autocomplete = "off";
    input.setAttribute("aria-hidden", "true");
    // Detach from any ancestor <form> so FormData / POST submissions are never polluted
    input.setAttribute("form", "__hc_honeypot_detached__");
    input.dataset["hcHoneypot"] = "true";
    // Visually hidden without display:none so naive form-fill bots still see and fill it
    input.style.position = "absolute";
    input.style.left = "-9999px";
    input.style.width = "1px";
    input.style.height = "1px";
    input.style.opacity = "0";
    input.style.pointerEvents = "none";
    container.appendChild(input);
    this.honeypotInput = input;
  }

  destroy(): void {
    this.honeypotInput?.remove();
    this.honeypotInput = null;
  }

  startAttempt(): void {
    this.attemptStartedAt = monotonicNow();
    this.attemptStartedAtSet = true;
    this.untrustedEvents = 0;
  }

  recordInteraction(isTrusted: boolean): void {
    if (!isTrusted) {
      this.untrustedEvents += 1;
    }
  }

  isHoneypotTriggered(): boolean {
    return Boolean(this.honeypotInput && this.honeypotInput.value.trim().length > 0);
  }

  getHoneypotValue(): string {
    return this.honeypotInput?.value ?? "";
  }

  getElapsedMs(): number {
    return this.attemptStartedAtSet
      ? Math.max(0, Math.round(monotonicNow() - this.attemptStartedAt))
      : 0;
  }

  getUntrustedEvents(): number {
    return this.untrustedEvents;
  }

  recordOutcome(verified: boolean, config: ResolvedAntiBotConfig): void {
    if (verified) {
      this.consecutiveFailures = 0;
      this.cooldownUntil = 0;
      return;
    }

    this.consecutiveFailures += 1;
    if (
      config.enabled &&
      config.maxFailuresBeforeCooldown > 0 &&
      config.cooldownMs > 0 &&
      this.consecutiveFailures >= config.maxFailuresBeforeCooldown
    ) {
      const multiplier = Math.min(4, this.consecutiveFailures - config.maxFailuresBeforeCooldown + 1);
      this.cooldownUntil = monotonicNow() + config.cooldownMs * multiplier;
    }
  }

  reset(): void {
    this.attemptStartedAt = 0;
    this.attemptStartedAtSet = false;
    this.untrustedEvents = 0;
    this.consecutiveFailures = 0;
    this.cooldownUntil = 0;
    if (this.honeypotInput) {
      this.honeypotInput.value = "";
    }
  }

  getCooldownRemainingMs(now = monotonicNow()): number {
    return this.cooldownUntil > 0 ? Math.max(0, this.cooldownUntil - now) : 0;
  }

  evaluateSignals(
    questionCount: number,
    config: ResolvedAntiBotConfig,
    powVerified: boolean,
  ): { signals: VerificationSignals; rejectionReason?: string } {
    const solveDurationMs = this.getElapsedMs();
    const honeypotTriggered = config.honeypot && this.isHoneypotTriggered();
    const minTotalMs = config.minQuestionTimeMs * Math.max(1, questionCount);
    const tooFast = config.enabled && minTotalMs > 0 && solveDurationMs < minTotalMs;
    const untrustedFlag = config.requireTrustedEvents && this.untrustedEvents > 0;

    const signals: VerificationSignals = {
      solveDurationMs,
      honeypotTriggered,
      untrustedEvents: this.untrustedEvents,
      tooFast,
      powVerified,
    };

    if (honeypotTriggered || untrustedFlag || tooFast || (config.powDifficulty > 0 && !powVerified)) {
      return {
        signals,
        rejectionReason: "Verification could not be completed. Please try again.",
      };
    }

    return { signals };
  }
}
