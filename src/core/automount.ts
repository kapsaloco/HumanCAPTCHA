import type {
  AccentColor,
  ButtonStyle,
  Difficulty,
  DisplayMode,
  HumanCaptchaError,
  HumanCaptchaOptions,
  HumanCaptchaResult,
  Theme,
  WidgetRadius,
  WidgetSize,
} from "../types";
import { HumanCaptcha } from "./captcha";

const VALID_DIFFICULTIES = new Set<string>(["random", "easy", "medium", "hard", "impossible"]);
const VALID_THEMES = new Set<string>(["light", "dark", "auto"]);
const VALID_ACCENTS = new Set<string>(["blue", "black", "red", "green", "pink", "cyan", "orange"]);
const VALID_MODES = new Set<string>(["modal", "inline"]);
const VALID_SIZES = new Set<string>(["normal", "compact"]);
const VALID_BUTTON_STYLES = new Set<string>(["checkbox", "button", "invisible"]);
const VALID_RADII = new Set<string>(["sharp", "rounded", "pill"]);

const mountedInstances = new WeakMap<HTMLElement, HumanCaptcha>();

function parseBoolAttr(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === "" || normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return undefined;
}

function parseNumberAttr(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseIntAttr(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : undefined;
}

function resolveGlobalCallback(
  name: string | undefined,
): ((result: HumanCaptchaResult) => void) | undefined {
  if (!name || typeof window === "undefined") {
    return undefined;
  }
  const fn = (window as unknown as Record<string, unknown>)[name.trim()];
  return typeof fn === "function" ? (fn as (result: HumanCaptchaResult) => void) : undefined;
}

function resolveGlobalVoidCallback(name: string | undefined): (() => void) | undefined {
  if (!name || typeof window === "undefined") {
    return undefined;
  }
  const fn = (window as unknown as Record<string, unknown>)[name.trim()];
  return typeof fn === "function" ? (fn as () => void) : undefined;
}

function resolveGlobalErrorCallback(
  name: string | undefined,
): ((error: HumanCaptchaError) => void) | undefined {
  if (!name || typeof window === "undefined") {
    return undefined;
  }
  const fn = (window as unknown as Record<string, unknown>)[name.trim()];
  return typeof fn === "function" ? (fn as (error: HumanCaptchaError) => void) : undefined;
}

/**
 * Returns the HumanCaptcha instance mounted via autoMountCaptchas() on a given element.
 */
export function getCaptchaInstance(element: HTMLElement): HumanCaptcha | undefined {
  return mountedInstances.get(element);
}

/**
 * Finds all unmounted `[data-human-captcha]` or `.human-captcha` elements inside `root`
 * and initializes them declaratively from their `data-*` HTML attributes.
 */
export function autoMountCaptchas(root: ParentNode = document): HumanCaptcha[] {
  const elements = Array.from(
    root.querySelectorAll<HTMLElement>("[data-human-captcha], .human-captcha"),
  );
  const created: HumanCaptcha[] = [];

  for (const el of elements) {
    if (el.dataset["hcMounted"] === "true" || mountedInstances.has(el)) {
      continue;
    }

    const d = el.dataset;
    const difficulty =
      d["difficulty"] && VALID_DIFFICULTIES.has(d["difficulty"])
        ? (d["difficulty"] as Difficulty)
        : undefined;
    const theme =
      d["theme"] && VALID_THEMES.has(d["theme"]) ? (d["theme"] as Theme) : undefined;
    const rawAccent = d["accentColor"] ?? d["accent"];
    const accentColor =
      rawAccent && VALID_ACCENTS.has(rawAccent) ? (rawAccent as AccentColor) : undefined;
    const mode = d["mode"] && VALID_MODES.has(d["mode"]) ? (d["mode"] as DisplayMode) : undefined;
    const size = d["size"] && VALID_SIZES.has(d["size"]) ? (d["size"] as WidgetSize) : undefined;
    const buttonStyle =
      d["buttonStyle"] && VALID_BUTTON_STYLES.has(d["buttonStyle"])
        ? (d["buttonStyle"] as ButtonStyle)
        : undefined;
    const label = d["label"]?.trim() || undefined;
    const radius =
      d["radius"] && VALID_RADII.has(d["radius"]) ? (d["radius"] as WidgetRadius) : undefined;
    const backdropBlur = parseBoolAttr(d["backdropBlur"]);

    const questionCount = parseNumberAttr(d["questionCount"]);
    const tokenTtlMs = parseNumberAttr(d["tokenTtl"]);
    const analysisDurationMs = parseNumberAttr(d["analysisDuration"]);
    const showResultScreen = parseBoolAttr(d["showResultScreen"]);
    const showLoadingScreen = parseBoolAttr(d["showLoadingScreen"]);
    const showTraits = parseBoolAttr(d["showTraits"]);
    const fairMode = parseBoolAttr(d["fairMode"]);
    const mechanicalCheck = parseBoolAttr(d["mechanicalCheck"]);
    const aiAgentBait = parseBoolAttr(d["aiAgentBait"]);
    const blockFormSubmit = parseBoolAttr(d["blockFormSubmit"]);
    const inputName = d["inputName"]?.trim() || (el.closest("form") ? "hc-response" : undefined);
    const challengeUrl = d["challengeUrl"]?.trim() || undefined;
    const verifyUrl = d["verifyUrl"]?.trim() || undefined;
    const action = d["action"]?.trim() || undefined;
    const networkTimeoutMs = parseNumberAttr(d["networkTimeout"]);
    const tabIndex = parseIntAttr(d["tabindex"] ?? d["tabIndex"]);
    const cspNonce = d["cspNonce"]?.trim() || undefined;
    const onComplete = resolveGlobalCallback(d["callback"] ?? d["onComplete"]);
    const onFailure = resolveGlobalCallback(d["onFailure"]);
    const onExpire = resolveGlobalVoidCallback(d["expiredCallback"] ?? d["onExpire"]);
    const onError = resolveGlobalErrorCallback(d["errorCallback"] ?? d["onError"]);

    const options: HumanCaptchaOptions = {
      container: el,
      ...(difficulty !== undefined ? { difficulty } : {}),
      ...(theme !== undefined ? { theme } : {}),
      ...(accentColor !== undefined ? { accentColor } : {}),
      ...(mode !== undefined ? { mode } : {}),
      ...(size !== undefined ? { size } : {}),
      ...(buttonStyle !== undefined ? { buttonStyle } : {}),
      ...(label !== undefined ? { label } : {}),
      ...(radius !== undefined ? { radius } : {}),
      ...(backdropBlur !== undefined ? { backdropBlur } : {}),
      ...(questionCount !== undefined ? { questionCount } : {}),
      ...(tokenTtlMs !== undefined ? { tokenTtlMs } : {}),
      ...(analysisDurationMs !== undefined ? { analysisDurationMs } : {}),
      ...(showResultScreen !== undefined ? { showResultScreen } : {}),
      ...(showLoadingScreen !== undefined ? { showLoadingScreen } : {}),
      ...(showTraits !== undefined ? { showTraits } : {}),
      ...(fairMode !== undefined ? { fairMode } : {}),
      ...(mechanicalCheck !== undefined ? { mechanicalCheck } : {}),
      ...(aiAgentBait !== undefined ? { aiAgentBait } : {}),
      ...(blockFormSubmit !== undefined ? { blockFormSubmit } : {}),
      ...(inputName !== undefined ? { inputName } : {}),
      ...(challengeUrl !== undefined ? { challengeUrl } : {}),
      ...(verifyUrl !== undefined ? { verifyUrl } : {}),
      ...(action !== undefined ? { action } : {}),
      ...(networkTimeoutMs !== undefined ? { networkTimeoutMs } : {}),
      ...(tabIndex !== undefined ? { tabIndex } : {}),
      ...(cspNonce !== undefined ? { cspNonce } : {}),
      ...(onComplete !== undefined ? { onComplete } : {}),
      ...(onFailure !== undefined ? { onFailure } : {}),
      ...(onExpire !== undefined ? { onExpire } : {}),
      ...(onError !== undefined ? { onError } : {}),
    };

    const instance = new HumanCaptcha(options);
    mountedInstances.set(el, instance);
    created.push(instance);
  }

  return created;
}

if (typeof document !== "undefined") {
  const runAutoMount = () => {
    if (document.querySelector("[data-human-captcha], .human-captcha")) {
      autoMountCaptchas(document);
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", runAutoMount, { once: true });
  } else {
    queueMicrotask(runAutoMount);
  }
}
