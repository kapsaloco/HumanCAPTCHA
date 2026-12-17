import {
  ALL_QUESTIONS,
  DEFAULT_QUESTION_COUNT,
  DIFFICULTY_META,
  HumanCaptcha,
  QUESTION_BANK,
  type AccentColor,
  type ButtonStyle,
  type Difficulty,
  type DisplayMode,
  type HumanCaptchaOptions,
  type HumanCaptchaResult,
  type ImpossibleFinaleKind,
  type LegalDocument,
  type Question,
  type QuestionDifficulty,
  type Theme,
  type WidgetRadius,
  type WidgetSize,
} from "../src/index";

type CodeTab = "vanilla" | "react" | "cdn" | "server";
type PreviewContext = "demo" | "actual";

const FORM_INPUT_NAME = "hc-response";
const PAGE_THEME_KEY = "hc-page-theme";
const DIFFICULTY_ORDER: readonly Difficulty[] = [
  "random",
  "easy",
  "medium",
  "hard",
  "impossible",
];
const SVG_NS = "http://www.w3.org/2000/svg";

const pageThemeBtn = document.getElementById("btn-page-theme") as HTMLButtonElement;
const stageEl = document.getElementById("stage") as HTMLDivElement;
const stageSummaryEl = document.getElementById("stage-summary") as HTMLSpanElement;
const resultOutput = document.getElementById("result-output") as HTMLPreElement;
const callbackStatusEl = document.getElementById("callback-status") as HTMLSpanElement;
const codeSnippetEl = document.getElementById("code-snippet") as HTMLElement;
const codePanelEl = document.getElementById("panel-code") as HTMLDivElement;
const copyLiveRegion = document.getElementById("copy-live-region") as HTMLSpanElement;

const countAllEl = document.getElementById("count-all") as HTMLSpanElement;
const countEasyEl = document.getElementById("count-easy") as HTMLSpanElement;
const countMediumEl = document.getElementById("count-medium") as HTMLSpanElement;
const countHardEl = document.getElementById("count-hard") as HTMLSpanElement;
const countImpossibleEl = document.getElementById("count-impossible") as HTMLSpanElement;

const difficultyDropdown = document.getElementById("difficulty-dropdown") as HTMLDivElement;
const difficultyTrigger = document.getElementById("difficulty-trigger") as HTMLButtonElement;
const difficultyTriggerIcon = document.getElementById("difficulty-trigger-icon") as HTMLSpanElement;
const difficultyTriggerName = document.getElementById("difficulty-trigger-name") as HTMLSpanElement;
const difficultyTriggerSub = document.getElementById("difficulty-trigger-sub") as HTMLSpanElement;
const difficultyListbox = document.getElementById("difficulty-listbox") as HTMLUListElement;
const difficultyOptions = Array.from(
  difficultyListbox.querySelectorAll<HTMLLIElement>("[data-diff-value]"),
);
const difficultyHint = document.getElementById("difficulty-hint") as HTMLSpanElement;

const countRange = document.getElementById("question-count-range") as HTMLInputElement;
const countPill = document.getElementById("question-count-pill") as HTMLSpanElement;
const countMaxEl = document.getElementById("question-count-max") as HTMLSpanElement;
const directAccessToggle = document.getElementById("toggle-direct-access") as HTMLInputElement;
const skipLoadingToggle = document.getElementById("toggle-skip-loading") as HTMLInputElement;
const loadingDemoBtn = document.getElementById("btn-loading-demo") as HTMLButtonElement;
const loadingPreviewDialog = document.getElementById("loading-preview-dialog") as HTMLDialogElement;
const closeLoadingPreviewBtn = document.getElementById("btn-close-loading-preview") as HTMLButtonElement;
const showTraitsToggle = document.getElementById("toggle-show-traits") as HTMLInputElement;
const traitsDemoBtn = document.getElementById("btn-traits-demo") as HTMLButtonElement;
const traitsPreviewDialog = document.getElementById("traits-preview-dialog") as HTMLDialogElement;
const closeTraitsPreviewBtn = document.getElementById("btn-close-traits-preview") as HTMLButtonElement;
const fairModeToggle = document.getElementById("toggle-fair-mode") as HTMLInputElement;
const mechanicalCheckToggle = document.getElementById("toggle-mechanical-check") as HTMLInputElement;
const backdropBlurToggle = document.getElementById("toggle-backdrop-blur") as HTMLInputElement;
const triggerLabelInput = document.getElementById("trigger-label-input") as HTMLInputElement;
const ttlButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-ttl-opt]"),
);
const configPoolBadge = document.getElementById("config-pool-badge") as HTMLSpanElement;
const configClearBtn = document.getElementById("btn-config-clear") as HTMLButtonElement;

const previewButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-preview-opt]"),
);
const themeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-theme-opt]"),
);
const modeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-mode-opt]"),
);
const buttonStyleButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-button-style-opt]"),
);
const sizeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-size-opt]"),
);
const radiusButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-radius-opt]"),
);
const accentButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-accent-opt]"),
);
const accentColorLabel = document.getElementById("accent-color-label") as HTMLSpanElement;
const codeTabButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-code-tab]"),
);
const presetButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-preset]"),
);
const presetHintEl = document.getElementById("preset-hint") as HTMLSpanElement;
const copyButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-copy-target]"),
);

const pickerListEl = document.getElementById("question-picker-list") as HTMLDivElement;
const impossibleShowcaseEl = document.getElementById("impossible-showcase") as HTMLDivElement;
const impossibleCardsEl = document.getElementById("impossible-cards") as HTMLDivElement;
const pickerStatusBadge = document.getElementById("picker-status-badge") as HTMLSpanElement;
const filterButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-filter]"),
);
const questionSearchInput = document.getElementById("question-search") as HTMLInputElement;
const toggleSpoilersInput = document.getElementById("toggle-spoilers") as HTMLInputElement;
const selectVisibleBtn = document.getElementById("btn-select-visible") as HTMLButtonElement;
const clearSelectionBtn = document.getElementById("btn-clear-selection") as HTMLButtonElement;

const verifyBtn = document.getElementById("btn-verify") as HTMLButtonElement;
const resetBtn = document.getElementById("btn-reset") as HTMLButtonElement;
const resultBtn = document.getElementById("btn-result") as HTMLButtonElement;

const legalDialog = document.getElementById("legal-dialog") as HTMLDialogElement;
const legalDialogTitle = document.getElementById("legal-dialog-title") as HTMLHeadingElement;
const legalDialogBody = document.getElementById("legal-dialog-body") as HTMLDivElement;
const closeLegalBtn = document.getElementById("btn-close-legal") as HTMLButtonElement;
const openLegalButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-open-legal]"),
);

const previewDialog = document.getElementById("challenge-preview-dialog") as HTMLDialogElement;
const spoilerGateDialog = document.getElementById("spoiler-gate-dialog") as HTMLDialogElement;
const spoilerGatePrompt = document.getElementById("spoiler-gate-prompt") as HTMLDivElement;
const spoilerGateCaught = document.getElementById("spoiler-gate-caught") as HTMLDivElement;
const closeSpoilerGateBtn = document.getElementById("btn-close-spoiler-gate") as HTMLButtonElement;
const spoilerAiBtn = document.getElementById("btn-spoiler-ai") as HTMLButtonElement;
const spoilerHumanBtn = document.getElementById("btn-spoiler-human") as HTMLButtonElement;
const previewDialogTitle = document.getElementById("preview-dialog-title") as HTMLHeadingElement;
const previewDialogSub = document.getElementById("preview-dialog-sub") as HTMLParagraphElement;
const previewDialogMount = document.getElementById("challenge-preview-mount") as HTMLDivElement;
const closePreviewBtn = document.getElementById("btn-close-preview") as HTMLButtonElement;
const legalTabButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-legal-tab]"),
);

let captcha: HumanCaptcha | null = null;
let previewCaptcha: HumanCaptcha | null = null;
let currentDifficulty: Difficulty = "random";
let currentTheme: Theme = "light";
let currentAccent: AccentColor = "blue";
let currentMode: DisplayMode = "modal";
let currentButtonStyle: ButtonStyle = "checkbox";
let currentSize: WidgetSize = "normal";
let currentRadius: WidgetRadius = "rounded";
let currentLabel = "";
let backdropBlur = true;
let currentPreview: PreviewContext = "demo";
let directAccessMode = false;
let skipLoadingScreen = false;
let showTraits = false;
let fairMode = false;
let mechanicalCheck = false;
let tokenTtlMs = 120_000;
let activeCodeTab: CodeTab = "vanilla";
let activeFilter: "all" | QuestionDifficulty = "all";
let searchQuery = "";
let dropdownOpen = false;
let focusedOptionIdx = 0;
const selectedQuestionIds = new Set<string>();

const osDarkQuery =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

/* =========================================================
   Full Page Light / Dark Theme
   ========================================================= */
function applyPageTheme(theme: "light" | "dark", persist = false): void {
  document.documentElement.dataset["pageTheme"] = theme;
  const isDark = theme === "dark";
  pageThemeBtn.setAttribute("aria-pressed", String(isDark));
  pageThemeBtn.setAttribute(
    "aria-label",
    isDark ? "Switch to light mode" : "Switch to dark mode",
  );
  if (persist) {
    try {
      localStorage.setItem(PAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage failures
    }
  }
}

function initPageTheme(): void {
  const initial = document.documentElement.dataset["pageTheme"] === "dark" ? "dark" : "light";
  applyPageTheme(initial, false);
}

pageThemeBtn.addEventListener("click", () => {
  const current = document.documentElement.dataset["pageTheme"] === "dark" ? "dark" : "light";
  applyPageTheme(current === "dark" ? "light" : "dark", true);
});

/* =========================================================
   SVG Icons
   ========================================================= */
function createDifficultySvg(difficulty: Difficulty): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.6");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const addPath = (d: string, strokeWidth?: string) => {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    if (strokeWidth) p.setAttribute("stroke-width", strokeWidth);
    svg.appendChild(p);
  };

  if (difficulty === "easy") {
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "8");
    circle.setAttribute("cy", "8");
    circle.setAttribute("r", "6");
    svg.appendChild(circle);
    addPath("M5.75 6.75h.01M10.25 6.75h.01", "2");
    addPath("M5.5 9.75c.65 1 1.5 1.5 2.5 1.5s1.85-.5 2.5-1.5");
  } else if (difficulty === "medium") {
    addPath("M8 2L3 4.2v3.6c0 3.2 2.1 5.4 5 6.4 2.9-1 5-3.2 5-6.4V4.2L8 2z");
    addPath("M5.8 8.2l1.5 1.5 3-3.2");
  } else if (difficulty === "hard") {
    addPath("M5 3h6v3.5a3 3 0 0 1-6 0V3z");
    addPath("M5 4.2H3.2a1 1 0 0 0-1 1v.5A2.3 2.3 0 0 0 4.5 8H5");
    addPath("M11 4.2h1.8a1 1 0 0 1 1 1v.5A2.3 2.3 0 0 1 11.5 8H11");
    addPath("M8 9.5v2.8M5.5 13.5h5");
  } else if (difficulty === "impossible") {
    addPath(
      "M8 2.2c-3 0-5.2 2.1-5.2 4.9 0 1.8.9 3.2 2.2 4v1.7a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-1.7c1.3-.8 2.2-2.2 2.2-4 0-2.8-2.2-4.9-5.2-4.9z",
    );
    addPath("M6 7.5h.01M10 7.5h.01", "2.1");
    addPath("M6.8 11.4v2.4M9.2 11.4v2.4");
  } else {
    addPath("M2 4.5h2.3c1.1 0 1.9.6 2.5 1.5l2.4 4c.6.9 1.4 1.5 2.5 1.5H14");
    addPath("M12 9.5l2 2-2 2");
    addPath("M2 11.5h2.3c1.1 0 1.9-.6 2.5-1.5l2.4-4c.6-.9 1.4-1.5 2.5-1.5H14");
    addPath("M12 2.5l2 2-2 2");
  }

  return svg;
}

function initStaticCounts(): void {
  countAllEl.textContent = String(ALL_QUESTIONS.length);
  countEasyEl.textContent = String(QUESTION_BANK.easy.length);
  countMediumEl.textContent = String(QUESTION_BANK.medium.length);
  countHardEl.textContent = String(QUESTION_BANK.hard.length);
  countImpossibleEl.textContent = String(QUESTION_BANK.impossible.length);
}

function resolveStageTheme(theme: Theme): "light" | "dark" {
  if (theme === "light" || theme === "dark") {
    return theme;
  }
  return osDarkQuery?.matches ? "dark" : "light";
}

function syncStageTheme(): void {
  stageEl.dataset["theme"] = resolveStageTheme(currentTheme);
}

function setCallbackStatus(
  text: string,
  tone: "neutral" | "verified" | "failed" = "neutral",
): void {
  callbackStatusEl.textContent = text;
  callbackStatusEl.className =
    tone === "verified"
      ? "status-badge status-badge--verified"
      : tone === "failed"
        ? "status-badge status-badge--failed"
        : "status-badge";
}

function logPayload(label: string, payload: unknown): void {
  resultOutput.textContent = `// ${label}\n${JSON.stringify(payload, null, 2)}`;
}

function handleVerificationResult(
  label: string,
  result: HumanCaptchaResult,
): void {
  logPayload(label, result);

  if (result.verified) {
    setCallbackStatus(`Passed · ${result.humanityScore.toFixed(1)}%`, "verified");
  } else {
    setCallbackStatus(`Failed · ${result.humanityScore.toFixed(1)}%`, "failed");
  }
}

function getPoolSize(difficulty: Difficulty): number {
  if (selectedQuestionIds.size > 0) {
    return selectedQuestionIds.size;
  }
  if (difficulty === "random") {
    return (
      QUESTION_BANK.easy.length + QUESTION_BANK.medium.length + QUESTION_BANK.hard.length
    );
  }
  return QUESTION_BANK[difficulty].length;
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function syncDifficultyUI(): void {
  const meta = DIFFICULTY_META[currentDifficulty];
  difficultyTriggerIcon.className = `diff-icon diff-icon--${currentDifficulty}`;
  difficultyTriggerIcon.replaceChildren(createDifficultySvg(currentDifficulty));
  difficultyTriggerName.textContent = meta.label;
  difficultyTriggerSub.textContent = meta.subtitle;

  difficultyOptions.forEach((opt) => {
    const selected = opt.dataset["diffValue"] === currentDifficulty;
    opt.classList.toggle("diff-option--selected", selected);
    opt.setAttribute("aria-selected", String(selected));
  });
}

function closeDifficultyMenu(restoreFocus = false): void {
  if (!dropdownOpen) return;
  dropdownOpen = false;
  difficultyListbox.hidden = true;
  difficultyTrigger.setAttribute("aria-expanded", "false");
  difficultyTrigger.removeAttribute("aria-activedescendant");
  difficultyOptions.forEach((opt) => opt.classList.remove("diff-option--focused"));
  if (restoreFocus) {
    difficultyTrigger.focus();
  }
}

function highlightDifficultyOption(index: number): void {
  focusedOptionIdx = (index + difficultyOptions.length) % difficultyOptions.length;
  difficultyOptions.forEach((opt, i) => {
    const active = i === focusedOptionIdx;
    opt.classList.toggle("diff-option--focused", active);
    if (active) {
      difficultyTrigger.setAttribute("aria-activedescendant", opt.id);
    }
  });
}

function openDifficultyMenu(): void {
  if (difficultyTrigger.disabled || dropdownOpen) return;
  dropdownOpen = true;
  difficultyListbox.hidden = false;
  difficultyTrigger.setAttribute("aria-expanded", "true");
  const selectedIdx = DIFFICULTY_ORDER.indexOf(currentDifficulty);
  highlightDifficultyOption(selectedIdx >= 0 ? selectedIdx : 0);
}

function selectDifficulty(next: Difficulty): void {
  closeDifficultyMenu(true);
  if (next === currentDifficulty) return;
  const previous = currentDifficulty;
  currentDifficulty = next;
  if (selectedQuestionIds.size === 0) {
    if (next === "impossible") {
      countRange.value = "2";
    } else if (previous === "impossible" && countRange.value === "2") {
      countRange.value = String(DEFAULT_QUESTION_COUNT);
    }
  }
  syncDifficultyUI();
  mountCaptcha();
}

function syncControls(): void {
  const usingCustomIds = selectedQuestionIds.size > 0;
  const poolSize = Math.max(1, getPoolSize(currentDifficulty));
  const meta = DIFFICULTY_META[currentDifficulty];

  difficultyTrigger.disabled = usingCustomIds;

  if (usingCustomIds) {
    closeDifficultyMenu(false);
  }

  difficultyHint.textContent = usingCustomIds
    ? `Overridden by ${selectedQuestionIds.size} hand-picked question${selectedQuestionIds.size === 1 ? "" : "s"}.`
    : currentDifficulty === "random"
      ? `Pulls randomly from ${poolSize} standard questions (excludes Impossible).`
      : currentDifficulty === "impossible"
        ? `2 questions + 1 of 10 impossible challenges (dodging box, Do Not Click, 1.000s stopwatch, circle draw, card prompt, infinite terms, audio beep, slider, hold, or grid). Always fails.`
        : `${meta.subtitle} - ${poolSize} ${currentDifficulty} questions.`;

  countRange.max = String(poolSize);
  const currentValue = Math.min(
    poolSize,
    Math.max(1, Number(countRange.value) || DEFAULT_QUESTION_COUNT),
  );
  countRange.value = String(currentValue);
  countRange.setAttribute(
    "aria-valuetext",
    `${currentValue} ${currentValue === 1 ? "question" : "questions"} out of ${poolSize}`,
  );
  countMaxEl.textContent = String(poolSize);
  countPill.textContent = `${currentValue} ${currentValue === 1 ? "question" : "questions"}`;

  clearSelectionBtn.disabled = !usingCustomIds;
  configClearBtn.disabled = !usingCustomIds;

  if (usingCustomIds) {
    const label = `${selectedQuestionIds.size} hand-picked · showing ${currentValue}`;
    pickerStatusBadge.textContent = label;
    pickerStatusBadge.className = "status-badge status-badge--active";
    configPoolBadge.textContent = `${selectedQuestionIds.size} custom`;
    configPoolBadge.className = "status-badge status-badge--active";
  } else {
    pickerStatusBadge.textContent = `Using ${currentDifficulty} difficulty (${poolSize} available)`;
    pickerStatusBadge.className = "status-badge";
    configPoolBadge.textContent = `${meta.label} (${poolSize})`;
    configPoolBadge.className = "status-badge";
  }

  const diffSummary = usingCustomIds
    ? `Custom (${selectedQuestionIds.size})`
    : `${meta.label}${currentDifficulty === "hard" ? " · Ranked" : ""} (${poolSize})`;

  const themeSummary =
    currentTheme === "auto"
      ? `Auto (${capitalize(resolveStageTheme("auto"))})`
      : capitalize(currentTheme);

  const accessSummary = directAccessMode ? " · Direct Access" : "";
  const fairSummary = fairMode ? " · Fair" : "";
  const holdSummary = mechanicalCheck ? " · Hold" : "";
  const colorSummary = currentAccent !== "blue" ? ` · ${capitalize(currentAccent)}` : "";
  stageSummaryEl.textContent = `Difficulty: ${diffSummary} · ${currentValue} ${currentValue === 1 ? "question" : "questions"} · ${themeSummary}${colorSummary} · ${capitalize(currentMode)}${accessSummary}${fairSummary}${holdSummary}`;
}

function buildOptionsLines(
  options: {
    difficulty: Difficulty;
    questionCount: number;
    theme: Theme;
    accentColor: AccentColor;
    mode: DisplayMode;
    buttonStyle: ButtonStyle;
    size: WidgetSize;
    radius: WidgetRadius;
    label: string;
    backdropBlur: boolean;
    showResultScreen: boolean;
    showLoadingScreen: boolean;
    showTraits: boolean;
    fairMode: boolean;
    mechanicalCheck: boolean;
    tokenTtlMs: number;
    questionIds: string[];
    includeFormGuard: boolean;
  },
  indent: string,
): string[] {
  const lines: string[] = [];

  if (options.questionIds.length > 0) {
    const formattedIds = JSON.stringify(options.questionIds, null, 2).replace(
      /\n/g,
      `\n${indent}`,
    );
    lines.push(`${indent}questionIds: ${formattedIds},`);
  } else {
    lines.push(`${indent}difficulty: "${options.difficulty}",`);
  }

  lines.push(`${indent}questionCount: ${options.questionCount},`);

  if (options.theme !== "light") {
    lines.push(`${indent}theme: "${options.theme}",`);
  }
  if (options.accentColor !== "blue") {
    lines.push(`${indent}accentColor: "${options.accentColor}",`);
  }
  if (options.mode !== "modal") {
    lines.push(`${indent}mode: "${options.mode}",`);
  }
  if (options.buttonStyle !== "checkbox") {
    lines.push(`${indent}buttonStyle: "${options.buttonStyle}",`);
  }
  if (options.size !== "normal") {
    lines.push(`${indent}size: "${options.size}",`);
  }
  if (options.radius !== "rounded") {
    lines.push(`${indent}radius: "${options.radius}",`);
  }
  if (options.label.trim() && options.label.trim() !== "I am human") {
    lines.push(`${indent}label: ${JSON.stringify(options.label.trim())},`);
  }
  if (!options.backdropBlur) {
    lines.push(`${indent}backdropBlur: false,`);
  }
  if (!options.showResultScreen) {
    lines.push(`${indent}showResultScreen: false,`);
  }
  if (!options.showLoadingScreen) {
    lines.push(`${indent}showLoadingScreen: false,`);
  }
  if (options.showTraits) {
    lines.push(`${indent}showTraits: true,`);
  }
  if (options.fairMode) {
    lines.push(`${indent}fairMode: true,`);
  }
  if (options.mechanicalCheck) {
    lines.push(`${indent}mechanicalCheck: true,`);
  }
  if (options.tokenTtlMs !== 120_000) {
    lines.push(`${indent}tokenTtlMs: ${options.tokenTtlMs},`);
  }
  if (options.includeFormGuard) {
    lines.push(`${indent}inputName: "${FORM_INPUT_NAME}",`);
    lines.push(`${indent}blockFormSubmit: true,`);
  }

  return lines;
}

function updateCodeSnippet(): void {
  syncActivePreset();
  const questionCount = Number(countRange.value) || DEFAULT_QUESTION_COUNT;
  const questionIds = Array.from(selectedQuestionIds);

  const opts = {
    difficulty: currentDifficulty,
    questionCount,
    theme: currentTheme,
    accentColor: currentAccent,
    mode: currentMode,
    buttonStyle: currentButtonStyle,
    size: currentSize,
    radius: currentRadius,
    label: currentLabel,
    backdropBlur,
    showResultScreen: !directAccessMode,
    showLoadingScreen: !skipLoadingScreen,
    showTraits,
    fairMode,
    mechanicalCheck,
    tokenTtlMs,
    questionIds,
    includeFormGuard: currentPreview === "actual",
  };

  if (activeCodeTab === "vanilla") {
    const lines = [
      'import { HumanCaptcha } from "human-captcha";',
      "",
      "const captcha = new HumanCaptcha({",
      '  container: "#captcha",',
      ...buildOptionsLines(opts, "  "),
      "  onComplete: (result) => {",
      '    console.log("Passed:", result.token, result.pow);',
      "  },",
      "  onExpire: () => {",
      '    console.log("Token expired - re-verify required");',
      "  },",
      "});",
      "",
      "// Or await verification directly on any protected action:",
      "// const result = await captcha.verify();",
      "// if (result?.verified) window.location.href = '/dashboard';",
    ];
    codeSnippetEl.textContent = lines.join("\n");
    return;
  }

  if (activeCodeTab === "react") {
    const lines = [
      'import { useEffect, useRef } from "react";',
      'import { HumanCaptcha, type HumanCaptchaResult } from "human-captcha";',
      "",
      "export function CaptchaGate({",
      "  onAccessGranted,",
      "}: {",
      "  onAccessGranted: (result: HumanCaptchaResult) => void;",
      "}) {",
      "  const containerRef = useRef<HTMLDivElement>(null);",
      "",
      "  useEffect(() => {",
      "    if (!containerRef.current) return;",
      "",
      "    const captcha = new HumanCaptcha({",
      "      container: containerRef.current,",
      ...buildOptionsLines(opts, "      "),
      "      onComplete: onAccessGranted,",
      "    });",
      "",
      "    return () => captcha.destroy();",
      "  }, [onAccessGranted]);",
      "",
      "  return <div ref={containerRef} />;",
      "}",
    ];
    codeSnippetEl.textContent = lines.join("\n");
    return;
  }

  if (activeCodeTab === "cdn") {
    const dataAttrs: string[] = [
      "  data-human-captcha",
      `  data-difficulty="${opts.difficulty}"`,
      `  data-question-count="${opts.questionCount}"`,
    ];
    if (opts.theme !== "light") dataAttrs.push(`  data-theme="${opts.theme}"`);
    if (opts.accentColor !== "blue") dataAttrs.push(`  data-accent="${opts.accentColor}"`);
    if (opts.mode !== "modal") dataAttrs.push(`  data-mode="${opts.mode}"`);
    if (opts.buttonStyle !== "checkbox") dataAttrs.push(`  data-button-style="${opts.buttonStyle}"`);
    if (opts.size !== "normal") dataAttrs.push(`  data-size="${opts.size}"`);
    if (opts.radius !== "rounded") dataAttrs.push(`  data-radius="${opts.radius}"`);
    if (opts.label.trim() && opts.label.trim() !== "I am human") {
      dataAttrs.push(`  data-label="${opts.label.trim().replace(/"/g, "&quot;")}"`);
    }
    if (!opts.backdropBlur) dataAttrs.push('  data-backdrop-blur="false"');
    if (!opts.showResultScreen) dataAttrs.push('  data-show-result-screen="false"');
    if (!opts.showLoadingScreen) dataAttrs.push('  data-show-loading-screen="false"');
    if (opts.showTraits) dataAttrs.push('  data-show-traits="true"');
    if (opts.fairMode) dataAttrs.push('  data-fair-mode="true"');
    if (opts.mechanicalCheck) dataAttrs.push('  data-mechanical-check="true"');
    if (opts.tokenTtlMs !== 120_000) dataAttrs.push(`  data-token-ttl="${opts.tokenTtlMs}"`);
    if (opts.includeFormGuard) dataAttrs.push('  data-block-form-submit="true"');

    const lines = [
      "<!-- Zero-JS declarative drop-in (auto-mounts inside any HTML form) -->",
      "<div",
      ...dataAttrs,
      "></div>",
      '<script src="https://unpkg.com/human-captcha@1/dist/human-captcha.global.js"></script>',
      "",
      "<!-- Or mount manually via window.HumanCAPTCHA.HumanCaptcha -->",
    ];
    codeSnippetEl.textContent = lines.join("\n");
    return;
  }

  // Server-Verified Mode (human-captcha/server)
  const lines = [
    "// 1. Client (runs anywhere - zero extra server bytes in browser bundle)",
    'import { HumanCaptcha } from "human-captcha";',
    "",
    "new HumanCaptcha({",
    '  container: "#captcha",',
    '  challengeUrl: "/api/captcha/challenge",',
    '  verifyUrl: "/api/captcha/verify",',
    `  difficulty: "${opts.difficulty}",`,
    `  questionCount: ${opts.questionCount},`,
    ...(opts.accentColor !== "blue" ? [`  accentColor: "${opts.accentColor}",`] : []),
    ...(opts.theme !== "light" ? [`  theme: "${opts.theme}",`] : []),
    "  showResultScreen: false,",
    "  blockFormSubmit: true,",
    '  action: "signup",',
    "});",
    "",
    "// 2. Server (Node 20+, Next.js, Express, Cloudflare Workers, Deno, Bun)",
    'import { createCaptchaVerifier } from "human-captcha/server";',
    "",
    "// Generate 32+ random bytes (e.g. openssl rand -base64 32); supports [newSecret, oldSecret] rotation",
    "const captchaServer = createCaptchaVerifier({",
    "  secret: process.env.HUMAN_CAPTCHA_SECRET!,",
    '  hostname: "example.com", // Server-owned relying-party hostname',
    '  action: "signup",',
    "});",
    "",
    "// GET /api/captcha/challenge (serve with Cache-Control: no-store; optionally bind visitor IP via HMAC)",
    `const challenge = await captchaServer.createChallenge({ difficulty: "${opts.difficulty}", questionCount: ${opts.questionCount}, clientIp });`,
    "",
    "// POST /api/captcha/verify (cap request body size <= 16 KB & rate-limit route)",
    "const verifyRes = await captchaServer.verifyChallenge(reqBody, { expectedClientIp: clientIp, onReject: (reason) => console.warn('CAPTCHA rejected:', reason) });",
    "",
    "// POST /api/signup (verify single-use token from formData.get('hc-response'))",
    "const check = await captchaServer.verifyToken(token, { expectedClientIp: clientIp });",
    'if (!check.valid) return new Response("Invalid CAPTCHA", { status: 403 });',
  ];
  codeSnippetEl.textContent = lines.join("\n");
}

function mountCaptcha(): void {
  syncControls();
  syncStageTheme();
  captcha?.destroy();

  const questionCount = Number(countRange.value) || DEFAULT_QUESTION_COUNT;
  const questionIds = Array.from(selectedQuestionIds);

  const config: HumanCaptchaOptions = {
    container: "#captcha",
    difficulty: currentDifficulty,
    questionCount,
    theme: currentTheme,
    accentColor: currentAccent,
    mode: currentMode,
    buttonStyle: currentButtonStyle,
    size: currentSize,
    radius: currentRadius,
    backdropBlur,
    ...(currentLabel.trim() ? { label: currentLabel.trim() } : {}),
    showResultScreen: !directAccessMode,
    showLoadingScreen: !skipLoadingScreen,
    showTraits,
    fairMode,
    mechanicalCheck,
    tokenTtlMs,
    ...(questionIds.length > 0 ? { questionIds } : {}),
    onComplete: (result) => handleVerificationResult("onComplete fired", result),
    onFailure: (result) => handleVerificationResult("onFailure fired", result),
    onExpire: () => {
      setCallbackStatus("Token expired", "failed");
      logPayload("onExpire fired (token TTL elapsed)", {
        isVerified: false,
        token: null,
      });
    },
  };

  captcha = new HumanCaptcha(config);
  updateCodeSnippet();
}

function getVisibleQuestions(): readonly Question[] {
  const q = searchQuery.trim().toLowerCase();
  return ALL_QUESTIONS.filter((question) => {
    if (activeFilter !== "all" && question.difficulty !== activeFilter) {
      return false;
    }
    if (!q) {
      return true;
    }
    return (
      question.prompt.toLowerCase().includes(q) ||
      question.category.toLowerCase().includes(q) ||
      question.id.toLowerCase().includes(q) ||
      question.difficulty.toLowerCase().includes(q) ||
      DIFFICULTY_META[question.difficulty].subtitle.toLowerCase().includes(q)
    );
  });
}

function syncPickerCheckboxes(): void {
  const labels = pickerListEl.querySelectorAll<HTMLLabelElement>(".picker-item");
  labels.forEach((label) => {
    const id = label.dataset["questionId"];
    if (!id) return;
    const checked = selectedQuestionIds.has(id);
    label.classList.toggle("picker-item--checked", checked);
    const input = label.querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (input) {
      input.checked = checked;
    }
  });
}

interface ImpossibleShowcaseItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  keywords: string;
  kind: ImpossibleFinaleKind;
}

const IMPOSSIBLE_SHOWCASE_ITEMS: readonly ImpossibleShowcaseItem[] = [
  {
    id: "gaslight-box",
    title: "Gaslight Moving Box",
    subtitle: "Dodges forever; Enter/Tab disabled",
    description: "Try clicking 'Click here to pass'. Manage to beat it via DevTools and get roasted.",
    keywords: "gaslight moving button dodge devtools script kiddie evasive",
    kind: "gaslight-box",
  },
  {
    id: "do-not-click",
    title: "Do Not Click (5s)",
    subtitle: "Human impulse control audit",
    description: "Click the big red button to fail immediately; wait 5.0s to fail as an idle bot.",
    keywords: "do not click red button impulse 5 seconds countdown idle",
    kind: "do-not-click",
  },
  {
    id: "stopwatch",
    title: "1.000s Stopwatch (3 Tries)",
    subtitle: "Exact millisecond reflex check",
    description: "Miss 3 times for bad reflexes, or nail 1.000s dead-on to fail as a macro script.",
    keywords: "stopwatch timer 1.000 millisecond reflex tries macro",
    kind: "stopwatch",
  },
  {
    id: "perfect-circle",
    title: "Draw a Perfect Circle",
    subtitle: "99.9% geometric accuracy required",
    description: "Draw on the canvas: wobbly circles fail, and neat circles fail as a CNC machine.",
    keywords: "circle draw canvas geometry accuracy cnc compass",
    kind: "perfect-circle",
  },
  {
    id: "credit-card-text",
    title: "Sketchy Text CAPTCHA",
    subtitle: "Distorted SVG asks for your card + CVV",
    description: "Old-school distorted CAPTCHA asking for your credit card (nothing is ever saved).",
    keywords: "credit card cvv text distorted svg phishing parody",
    kind: "credit-card-text",
  },
  {
    id: "infinite-terms",
    title: "Infinite Terms Scroll",
    subtitle: "Bottomless legal compliance test",
    description: "Scroll to the bottom of the Terms while new sections generate endlessly.",
    keywords: "infinite scroll terms clauses legal compliance bottomless",
    kind: "infinite-terms",
  },
  {
    id: "audio-captcha",
    title: "440Hz Audio CAPTCHA",
    subtitle: "Web Audio dial tone with zero digits",
    description: "Play the clip and type the 6-digit code whispered inside a plain 440Hz beep.",
    keywords: "audio sound 440hz beep dial tone digits whisper",
    kind: "audio-captcha",
  },
  {
    id: "precision-slider",
    title: "Precision Slider",
    subtitle: "Unreachable 2-decimal target",
    description: "Land on an exact 2-decimal target using a slider that snaps in 0.5% jumps.",
    keywords: "slider motor calibration precision 63.47 decimal",
    kind: "precision-slider",
  },
  {
    id: "rigged-hold",
    title: "Rigged Hold Trap",
    subtitle: "2.0s steadiness protocol",
    description: "Release early to fail for impatience, or hold 2.0s to fail as a robotic arm.",
    keywords: "hold patience steadiness robotic arm tremor",
    kind: "rigged-hold",
  },
  {
    id: "impossible-grid",
    title: "3x3 Grid: Inner Peace",
    subtitle: "Zero inner peace included",
    description: "Find inner peace among 3% battery, 99+ unread emails, Monday, and 404 errors.",
    keywords: "grid 3x3 inner peace battery monday visual",
    kind: "impossible-grid",
  },
];

function destroyPreviewCaptcha(): void {
  previewCaptcha?.destroy();
  previewCaptcha = null;
  previewDialogMount.replaceChildren();
}

function openImpossiblePreview(item: ImpossibleShowcaseItem): void {
  destroyPreviewCaptcha();
  previewDialogTitle.textContent = item.title;
  previewDialogSub.textContent = item.subtitle;

  const instance = new HumanCaptcha({
    container: previewDialogMount,
    difficulty: "impossible",
    mode: "inline",
    theme: resolveStageTheme(currentTheme),
    accentColor: currentAccent,
    showResultScreen: true,
    fairMode: true,
    antiBot: false,
    analysisDurationMs: 1200,
  });
  previewCaptcha = instance;

  if (!previewDialog.open) {
    previewDialog.showModal();
  }

  instance.startImpossibleFinale(item.kind);
}

function renderImpossibleShowcase(): void {
  const showForFilter = activeFilter === "all" || activeFilter === "impossible";
  if (!showForFilter) {
    impossibleShowcaseEl.hidden = true;
    return;
  }

  const q = searchQuery.trim().toLowerCase();
  const visible = IMPOSSIBLE_SHOWCASE_ITEMS.filter((item) => {
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.keywords.includes(q)
    );
  });

  if (visible.length === 0) {
    impossibleShowcaseEl.hidden = true;
    return;
  }

  impossibleShowcaseEl.hidden = false;
  impossibleCardsEl.replaceChildren();

  for (const item of visible) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "impossible-card";
    card.dataset["previewChallenge"] = item.id;

    const top = document.createElement("span");
    top.className = "impossible-card-top";
    const name = document.createElement("span");
    name.className = "impossible-card-name";
    name.textContent = item.title;
    const cta = document.createElement("span");
    cta.className = "impossible-card-cta";
    cta.textContent = "Try →";
    top.append(name, cta);

    const desc = document.createElement("span");
    desc.className = "impossible-card-desc";
    desc.textContent = item.description;

    card.append(top, desc);
    card.addEventListener("click", () => openImpossiblePreview(item));
    impossibleCardsEl.appendChild(card);
  }
}

function renderQuestionPicker(): void {
  renderImpossibleShowcase();
  pickerListEl.replaceChildren();
  const visible = getVisibleQuestions();

  if (visible.length === 0) {
    const empty = document.createElement("p");
    empty.className = "picker-empty";
    empty.textContent = "No questions match your current filter and search query.";
    pickerListEl.appendChild(empty);
    return;
  }

  for (const question of visible) {
    const isChecked = selectedQuestionIds.has(question.id);
    const label = document.createElement("label");
    label.className = isChecked ? "picker-item picker-item--checked" : "picker-item";
    label.dataset["questionId"] = question.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = isChecked;
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        selectedQuestionIds.add(question.id);
      } else {
        selectedQuestionIds.delete(question.id);
      }
      label.classList.toggle("picker-item--checked", checkbox.checked);
      mountCaptcha();
    });

    const body = document.createElement("div");
    body.className = "picker-item-body";

    const prompt = document.createElement("span");
    prompt.className = "picker-item-prompt";
    prompt.textContent = question.prompt;

    const meta = document.createElement("span");
    meta.className = "picker-item-meta";

    const tag = document.createElement("span");
    tag.className = `diff-tag diff-tag--${question.difficulty}`;
    tag.append(
      createDifficultySvg(question.difficulty),
      document.createTextNode(
        question.difficulty === "hard" ? "Hard · Ranked" : question.difficulty,
      ),
    );

    const cat = document.createElement("span");
    cat.textContent = question.category;

    const idCode = document.createElement("code");
    idCode.className = "picker-item-id";
    idCode.textContent = question.id;

    meta.append(tag, cat, idCode);
    body.append(prompt, meta);

    if (question.image) {
      const thumb = document.createElement("img");
      thumb.className = "picker-thumb";
      thumb.src = question.image;
      thumb.alt = question.imageAlt ?? question.prompt;
      thumb.loading = "lazy";
      body.appendChild(thumb);
    }

    const maxDelta = Math.max(...question.options.map((o) => o.scoreDelta));
    const optionsList = document.createElement("ul");
    optionsList.className = "picker-options";

    for (const option of question.options) {
      const isBest = option.scoreDelta === maxDelta && maxDelta > 0;
      const li = document.createElement("li");
      li.className = isBest ? "picker-option picker-option--best" : "picker-option";

      const optText = document.createElement("span");
      optText.className = "picker-option-label";
      optText.textContent = isBest ? `✓ ${option.label}` : option.label;

      const delta = document.createElement("span");
      const sign = option.scoreDelta > 0 ? "+" : "";
      delta.className = isBest
        ? "picker-delta picker-delta--best"
        : option.scoreDelta < 0
          ? "picker-delta picker-delta--neg"
          : "picker-delta";
      delta.textContent = `${sign}${option.scoreDelta}`;

      li.append(optText, delta);
      optionsList.appendChild(li);
    }

    body.appendChild(optionsList);
    label.append(checkbox, body);
    pickerListEl.appendChild(label);
  }
}

/* =========================================================
   Copy Helper
   ========================================================= */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to textarea selection
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  textarea.remove();
  return ok;
}

copyButtons.forEach((btn) => {
  const originalLabel = btn.textContent ?? "Copy";
  let resetTimer: ReturnType<typeof setTimeout> | undefined;

  btn.addEventListener("click", async () => {
    const targetId = btn.dataset["copyTarget"];
    if (!targetId) return;
    const source = document.getElementById(targetId);
    const text = source?.textContent?.trim();
    if (!text) return;

    const copied = await copyText(text);
    if (!copied) return;

    btn.textContent = "Copied!";
    copyLiveRegion.textContent = "Copied to clipboard.";
    if (resetTimer !== undefined) {
      clearTimeout(resetTimer);
    }
    resetTimer = setTimeout(() => {
      btn.textContent = originalLabel;
      copyLiveRegion.textContent = "";
    }, 1800);
  });
});

/* =========================================================
   Difficulty Dropdown Events
   ========================================================= */
const settingsDrawer = document.getElementById("configuration") as HTMLElement;
document.getElementById("configuration-question-link")?.addEventListener("click", () => {
  settingsDrawer.hidePopover?.();
});
const playground = document.getElementById("playground") as HTMLElement;
document.addEventListener("focusin", (event) => {
  if (
    event.target instanceof Node &&
    !playground.contains(event.target) &&
    typeof settingsDrawer.hidePopover === "function" &&
    settingsDrawer.matches(":popover-open")
  ) {
    settingsDrawer.hidePopover();
  }
});

difficultyTrigger.addEventListener("click", () => {
  if (dropdownOpen) {
    closeDifficultyMenu(false);
  } else {
    openDifficultyMenu();
  }
});

difficultyTrigger.addEventListener("keydown", (event) => {
  if (difficultyTrigger.disabled) return;

  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!dropdownOpen) {
      openDifficultyMenu();
    } else {
      highlightDifficultyOption(focusedOptionIdx + (event.key === "ArrowDown" ? 1 : -1));
    }
  } else if (event.key === "Home" && dropdownOpen) {
    event.preventDefault();
    highlightDifficultyOption(0);
  } else if (event.key === "End" && dropdownOpen) {
    event.preventDefault();
    highlightDifficultyOption(difficultyOptions.length - 1);
  } else if ((event.key === "Enter" || event.key === " ") && dropdownOpen) {
    event.preventDefault();
    const chosen = DIFFICULTY_ORDER[focusedOptionIdx];
    if (chosen) {
      selectDifficulty(chosen);
    }
  } else if (event.key === "Escape" && dropdownOpen) {
    event.preventDefault();
    closeDifficultyMenu(true);
  }
});

difficultyOptions.forEach((opt, idx) => {
  opt.addEventListener("mouseenter", () => highlightDifficultyOption(idx));
  opt.addEventListener("click", () => {
    const value = opt.dataset["diffValue"] as Difficulty | undefined;
    if (value) {
      selectDifficulty(value);
    }
  });
});

document.addEventListener("click", (event) => {
  if (dropdownOpen && !difficultyDropdown.contains(event.target as Node)) {
    closeDifficultyMenu(false);
  }
});

/* =========================================================
   Preview Mode & Direct Access
   ========================================================= */
previewButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextPreview = (btn.dataset["previewOpt"] as PreviewContext) ?? "demo";
    if (nextPreview === currentPreview) return;
    currentPreview = nextPreview;
    previewButtons.forEach((b) => {
      const active = b.dataset["previewOpt"] === currentPreview;
      b.classList.toggle("seg-btn--active", active);
      b.setAttribute("aria-pressed", String(active));
    });

    const isActual = currentPreview === "actual";

    // Normal Mode enables direct access and fair scoring.
    directAccessMode = isActual;
    directAccessToggle.checked = isActual;
    fairMode = isActual;
    fairModeToggle.checked = isActual;

    mountCaptcha();
  });
});

fairModeToggle.addEventListener("change", () => {
  fairMode = fairModeToggle.checked;
  captcha?.setFairMode(fairMode);
  syncControls();
  updateCodeSnippet();
});

mechanicalCheckToggle.addEventListener("change", () => {
  mechanicalCheck = mechanicalCheckToggle.checked;
  captcha?.setMechanicalCheck(mechanicalCheck);
  syncControls();
  updateCodeSnippet();
});

ttlButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextTtl = Number(btn.dataset["ttlOpt"] ?? "120000");
    if (nextTtl === tokenTtlMs) return;
    tokenTtlMs = nextTtl;
    ttlButtons.forEach((b) => {
      const active = Number(b.dataset["ttlOpt"]) === tokenTtlMs;
      b.classList.toggle("seg-btn--active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    captcha?.setTokenTtlMs(tokenTtlMs);
    updateCodeSnippet();
  });
});

directAccessToggle.addEventListener("change", () => {
  directAccessMode = directAccessToggle.checked;
  captcha?.setShowResultScreen(!directAccessMode);
  syncControls();
  updateCodeSnippet();
});

skipLoadingToggle.addEventListener("change", () => {
  skipLoadingScreen = skipLoadingToggle.checked;
  captcha?.setShowLoadingScreen(!skipLoadingScreen);
  updateCodeSnippet();
});

function bindSettingsPreview(
  trigger: HTMLButtonElement,
  dialog: HTMLDialogElement,
  backButton: HTMLButtonElement,
): void {
  trigger.addEventListener("click", () => {
    if (dialog.open) return;
    trigger.focus({ preventScroll: true });
    dialog.showModal();
  });

  backButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

showTraitsToggle.addEventListener("change", () => {
  showTraits = showTraitsToggle.checked;
  captcha?.setShowTraits(showTraits);
  updateCodeSnippet();
});

bindSettingsPreview(loadingDemoBtn, loadingPreviewDialog, closeLoadingPreviewBtn);
bindSettingsPreview(traitsDemoBtn, traitsPreviewDialog, closeTraitsPreviewBtn);

function handleResetSession(): void {
  captcha?.reset();
  setCallbackStatus("Reset", "neutral");
  resultOutput.textContent = "// Session reset. Click 'I am human' or verify().";
}

resetBtn.addEventListener("click", handleResetSession);

verifyBtn.addEventListener("click", async () => {
  if (!captcha) return;
  const result = await captcha.verify();
  if (!result) {
    setCallbackStatus("Cancelled", "neutral");
    logPayload("await captcha.verify() resolved (cancelled)", null);
    return;
  }
  logPayload("await captcha.verify() resolved", {
    verified: result.verified,
    token: result.token ?? null,
    result,
  });
});

resultBtn.addEventListener("click", () => {
  const token = captcha?.getToken() ?? null;
  const verified = captcha?.isVerified() ?? false;
  const result = captcha?.getResult() ?? null;
  logPayload("Fetch pass status & token", {
    isVerified: verified,
    token,
    result,
  });
  if (!result) {
    setCallbackStatus("Not verified yet", "neutral");
  }
});

/* =========================================================
   Widget Theme & Display Mode Live Setters
   ========================================================= */
themeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextTheme = (btn.dataset["themeOpt"] as Theme) ?? "light";
    if (nextTheme === currentTheme) return;
    currentTheme = nextTheme;
    themeButtons.forEach((b) => {
      const active = b.dataset["themeOpt"] === currentTheme;
      b.classList.toggle("seg-btn--active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    captcha?.setTheme(currentTheme);
    syncStageTheme();
    syncControls();
    updateCodeSnippet();
  });
});

osDarkQuery?.addEventListener("change", () => {
  if (currentTheme === "auto") {
    syncStageTheme();
    syncControls();
  }
});

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextMode = (btn.dataset["modeOpt"] as DisplayMode) ?? "modal";
    if (nextMode === currentMode) return;
    currentMode = nextMode;
    modeButtons.forEach((b) => {
      const active = b.dataset["modeOpt"] === currentMode;
      b.classList.toggle("seg-btn--active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    captcha?.setMode(currentMode);
    syncControls();
    updateCodeSnippet();
  });
});

accentButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextAccent = (btn.dataset["accentOpt"] as AccentColor) ?? "blue";
    if (nextAccent === currentAccent) return;
    currentAccent = nextAccent;
    accentColorLabel.textContent = capitalize(currentAccent);
    accentButtons.forEach((b) => {
      const active = b.dataset["accentOpt"] === currentAccent;
      b.classList.toggle("color-swatch--active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    captcha?.setAccentColor(currentAccent);
    syncControls();
    updateCodeSnippet();
  });
});

buttonStyleButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextStyle = (btn.dataset["buttonStyleOpt"] as ButtonStyle) ?? "checkbox";
    if (nextStyle === currentButtonStyle) return;
    currentButtonStyle = nextStyle;
    buttonStyleButtons.forEach((b) => {
      const active = b.dataset["buttonStyleOpt"] === currentButtonStyle;
      b.classList.toggle("seg-btn--active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    captcha?.setButtonStyle(currentButtonStyle);
    updateCodeSnippet();
  });
});

sizeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextSize = (btn.dataset["sizeOpt"] as WidgetSize) ?? "normal";
    if (nextSize === currentSize) return;
    currentSize = nextSize;
    sizeButtons.forEach((b) => {
      const active = b.dataset["sizeOpt"] === currentSize;
      b.classList.toggle("seg-btn--active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    captcha?.setSize(currentSize);
    updateCodeSnippet();
  });
});

radiusButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextRadius = (btn.dataset["radiusOpt"] as WidgetRadius) ?? "rounded";
    if (nextRadius === currentRadius) return;
    currentRadius = nextRadius;
    radiusButtons.forEach((b) => {
      const active = b.dataset["radiusOpt"] === currentRadius;
      b.classList.toggle("seg-btn--active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    captcha?.setRadius(currentRadius);
    updateCodeSnippet();
  });
});

triggerLabelInput.addEventListener("input", () => {
  currentLabel = triggerLabelInput.value;
  captcha?.setLabel(currentLabel);
  updateCodeSnippet();
});

backdropBlurToggle.addEventListener("change", () => {
  backdropBlur = backdropBlurToggle.checked;
  captcha?.setBackdropBlur(backdropBlur);
  updateCodeSnippet();
});

/* =========================================================
   Code Studio Tabs
   ========================================================= */
function activateCodeTab(nextTab: CodeTab): void {
  activeCodeTab = nextTab;
  codeTabButtons.forEach((btn) => {
    const isActive = btn.dataset["codeTab"] === activeCodeTab;
    btn.classList.toggle("tab-btn--active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
    btn.tabIndex = isActive ? 0 : -1;
    if (isActive) {
      codePanelEl.setAttribute("aria-labelledby", btn.id);
    }
  });
  updateCodeSnippet();
}

codeTabButtons.forEach((btn, idx) => {
  btn.addEventListener("click", () => {
    const tab = (btn.dataset["codeTab"] as CodeTab) ?? "vanilla";
    activateCodeTab(tab);
  });

  btn.addEventListener("keydown", (event) => {
    let targetIdx = -1;
    if (event.key === "ArrowRight") {
      targetIdx = (idx + 1) % codeTabButtons.length;
    } else if (event.key === "ArrowLeft") {
      targetIdx = (idx - 1 + codeTabButtons.length) % codeTabButtons.length;
    } else if (event.key === "Home") {
      targetIdx = 0;
    } else if (event.key === "End") {
      targetIdx = codeTabButtons.length - 1;
    }

    if (targetIdx >= 0) {
      event.preventDefault();
      const targetBtn = codeTabButtons[targetIdx];
      if (targetBtn) {
        const tab = (targetBtn.dataset["codeTab"] as CodeTab) ?? "vanilla";
        activateCodeTab(tab);
        targetBtn.focus();
      }
    }
  });
});

/* =========================================================
   Question Bank Filters, Search & Bulk Actions
   ========================================================= */
filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextFilter = (btn.dataset["filter"] as "all" | QuestionDifficulty) ?? "all";
    activeFilter = nextFilter;
    filterButtons.forEach((b) => {
      const active = b.dataset["filter"] === activeFilter;
      b.classList.toggle("pill-btn--active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    renderQuestionPicker();
  });
});

questionSearchInput.addEventListener("input", () => {
  searchQuery = questionSearchInput.value;
  renderQuestionPicker();
});

let spoilersUnlocked = false;
let spoilerAiCaught = false;

function openSpoilerGate(): void {
  if (spoilerAiCaught) {
    return;
  }
  spoilerGatePrompt.hidden = false;
  spoilerGateCaught.hidden = true;
  closeSpoilerGateBtn.hidden = false;
  if (!spoilerGateDialog.open) {
    spoilerGateDialog.showModal();
  }
}

toggleSpoilersInput.addEventListener("change", () => {
  if (spoilerAiCaught) {
    toggleSpoilersInput.checked = false;
    return;
  }
  if (toggleSpoilersInput.checked && !spoilersUnlocked) {
    toggleSpoilersInput.checked = false;
    openSpoilerGate();
    return;
  }
  pickerListEl.classList.toggle("picker-list--show-answers", toggleSpoilersInput.checked);
});

spoilerHumanBtn.addEventListener("click", () => {
  if (spoilerAiCaught) {
    return;
  }
  spoilersUnlocked = true;
  toggleSpoilersInput.checked = true;
  pickerListEl.classList.add("picker-list--show-answers");
  spoilerGateDialog.close();
});

spoilerAiBtn.addEventListener("click", () => {
  if (spoilerAiCaught) {
    return;
  }
  spoilerAiCaught = true;
  toggleSpoilersInput.checked = false;
  toggleSpoilersInput.disabled = true;
  spoilerAiBtn.disabled = true;
  spoilerHumanBtn.disabled = true;
  closeSpoilerGateBtn.hidden = true;
  spoilerGatePrompt.hidden = true;
  spoilerGateCaught.hidden = false;
});

closeSpoilerGateBtn.addEventListener("click", () => {
  if (!spoilerAiCaught) {
    spoilerGateDialog.close();
  }
});

spoilerGateDialog.addEventListener("cancel", (event) => {
  if (spoilerAiCaught) {
    event.preventDefault();
  }
});

spoilerGateDialog.addEventListener("click", (event) => {
  if (event.target === spoilerGateDialog && !spoilerAiCaught) {
    spoilerGateDialog.close();
  }
});

selectVisibleBtn.addEventListener("click", () => {
  for (const question of getVisibleQuestions()) {
    selectedQuestionIds.add(question.id);
  }
  syncPickerCheckboxes();
  mountCaptcha();
});

function clearCustomSelection(): void {
  selectedQuestionIds.clear();
  countRange.value = String(DEFAULT_QUESTION_COUNT);
  syncPickerCheckboxes();
  mountCaptcha();
}

clearSelectionBtn.addEventListener("click", clearCustomSelection);
configClearBtn.addEventListener("click", clearCustomSelection);
countRange.addEventListener("input", mountCaptcha);

/* =========================================================
   Demo Page Privacy Policy & Terms of Service Dialog
   ========================================================= */
const LEGAL_SECTIONS: Record<LegalDocument, Array<{ heading: string; text: string }>> = {
  privacy: [
    {
      heading: "1. Local-First Processing",
      text: "In Simple Mode, all questions, scoring, and Proof-of-Work run 100% locally in your browser with zero network requests. When a host site enables Server-Verified Mode, only selected option IDs, Proof-of-Work proof, and solve timing are sent directly to that host website's own verification endpoint - never to George Kapsalakos or kapsalakos.com.",
    },
    {
      heading: "2. Cookies & Local Storage",
      text: "The HumanCAPTCHA widget sets zero cookies and zero browser storage entries. This demo page stores only your selected light/dark page theme in localStorage.",
    },
    {
      heading: "3. Host Website Responsibility",
      text: "Websites embedding HumanCAPTCHA receive only the verification outcome (pass/fail status, signed token, and classification) to guard forms or actions. Data submitted on those sites is governed by their respective privacy policies.",
    },
    {
      heading: "4. Session Retention",
      text: "Verification state lives strictly in page memory, expires automatically after the configured token lifetime, and clears when you reset the widget or leave the page.",
    },
  ],
  terms: [
    {
      heading: "1. Purpose & Attribution",
      text: "HumanCAPTCHA is an open-source interactive verification widget created by George Kapsalakos. Question scores, classifications, and traits are humorous outputs and make no scientific, medical, or legal claims.",
    },
    {
      heading: "2. Security & Deployment Modes",
      text: "Simple Mode runs entirely client-side as a lightweight deterrent and must not be relied upon to protect sensitive accounts or payments. For production anti-replay security, operators should deploy Server-Verified Mode (human-captcha/server) with a private HMAC secret and replay store.",
    },
    {
      heading: "3. MIT License",
      text: "HumanCAPTCHA is free and open-source software released under the MIT License. You may use, copy, modify, and embed it in personal or commercial websites provided the copyright notice is preserved.",
    },
    {
      heading: "4. No Warranty & Limitation of Liability",
      text: 'This software is provided "as is", without warranty of any kind. Neither George Kapsalakos nor contributors are liable for any damages, missed bots, or rejected humans.',
    },
  ],
};

function renderLegalModal(doc: LegalDocument): void {
  legalDialogTitle.textContent = doc === "privacy" ? "Privacy Policy" : "Terms of Service";
  legalTabButtons.forEach((btn) => {
    const active = btn.dataset["legalTab"] === doc;
    btn.classList.toggle("tab-btn--active", active);
    btn.setAttribute("aria-selected", String(active));
  });

  legalDialogBody.replaceChildren();
  for (const sec of LEGAL_SECTIONS[doc]) {
    const block = document.createElement("section");
    const h3 = document.createElement("h3");
    h3.textContent = sec.heading;
    const p = document.createElement("p");
    p.textContent = sec.text;
    block.append(h3, p);
    legalDialogBody.appendChild(block);
  }
}

openLegalButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const doc = (btn.dataset["openLegal"] as LegalDocument) ?? "privacy";
    renderLegalModal(doc);
    if (!legalDialog.open) {
      legalDialog.showModal();
    }
  });
});

legalTabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const doc = (btn.dataset["legalTab"] as LegalDocument) ?? "privacy";
    renderLegalModal(doc);
  });
});

closeLegalBtn.addEventListener("click", () => legalDialog.close());
legalDialog.addEventListener("click", (event) => {
  if (event.target === legalDialog) {
    legalDialog.close();
  }
});

closePreviewBtn.addEventListener("click", () => previewDialog.close());
previewDialog.addEventListener("close", destroyPreviewCaptcha);
previewDialog.addEventListener("click", (event) => {
  if (event.target === previewDialog) {
    previewDialog.close();
  }
});
previewDialogMount.addEventListener("humancaptcha:cancel", () => {
  if (previewDialog.open) {
    previewDialog.close();
  }
});

const DEFAULT_PRESET_HINT = "Pick a ready-made setup - syncs with Playground & snippet.";

interface QuickPreset {
  id: string;
  hint: string;
  difficulty: Difficulty;
  questionCount: number;
  preview: PreviewContext;
  directAccessMode: boolean;
  skipLoadingScreen: boolean;
  showTraits: boolean;
  fairMode: boolean;
  mechanicalCheck: boolean;
  codeTab?: CodeTab;
}

const FAST_PRESET: QuickPreset = {
  id: "fast",
  hint: "Fast: 2 easy questions, fair mode, skips loading & result screen.",
  difficulty: "easy",
  questionCount: 2,
  preview: "actual",
  directAccessMode: true,
  skipLoadingScreen: true,
  showTraits: false,
  fairMode: true,
  mechanicalCheck: false,
};

const QUICK_PRESETS: readonly QuickPreset[] = [
  FAST_PRESET,
  {
    id: "funny",
    hint: "Funny: 4 random questions, full result card, loading screen & observed traits.",
    difficulty: "random",
    questionCount: 4,
    preview: "demo",
    directAccessMode: false,
    skipLoadingScreen: false,
    showTraits: true,
    fairMode: false,
    mechanicalCheck: false,
  },
  {
    id: "gate",
    hint: "Real Gate: 3 medium questions, fair mode, 1.5s hold check & form blocking.",
    difficulty: "medium",
    questionCount: 3,
    preview: "actual",
    directAccessMode: true,
    skipLoadingScreen: false,
    showTraits: false,
    fairMode: true,
    mechanicalCheck: true,
  },
  {
    id: "impossible",
    hint: "Impossible: 2 trap questions + unwinnable finale. Always fails.",
    difficulty: "impossible",
    questionCount: 2,
    preview: "demo",
    directAccessMode: false,
    skipLoadingScreen: false,
    showTraits: true,
    fairMode: false,
    mechanicalCheck: false,
  },
  {
    id: "strict",
    hint: "Strict Server: 3 hard questions, instant HMAC server-verified setup.",
    difficulty: "hard",
    questionCount: 3,
    preview: "actual",
    directAccessMode: true,
    skipLoadingScreen: true,
    showTraits: false,
    fairMode: true,
    mechanicalCheck: false,
    codeTab: "server",
  },
];

function syncActivePreset(): void {
  const count = Number(countRange.value) || DEFAULT_QUESTION_COUNT;
  const matched =
    selectedQuestionIds.size === 0
      ? QUICK_PRESETS.find(
          (p) =>
            p.difficulty === currentDifficulty &&
            p.questionCount === count &&
            p.preview === currentPreview &&
            p.directAccessMode === directAccessMode &&
            p.skipLoadingScreen === skipLoadingScreen &&
            p.showTraits === showTraits &&
            p.fairMode === fairMode &&
            p.mechanicalCheck === mechanicalCheck &&
            (!p.codeTab || p.codeTab === activeCodeTab),
        )
      : undefined;

  presetButtons.forEach((btn) => {
    const active = matched?.id === btn.dataset["preset"];
    btn.classList.toggle("preset-btn--active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  presetHintEl.textContent = matched ? matched.hint : DEFAULT_PRESET_HINT;
}

function applyPreset(preset: QuickPreset): void {
  selectedQuestionIds.clear();
  syncPickerCheckboxes();

  currentDifficulty = preset.difficulty;
  countRange.value = String(preset.questionCount);
  currentPreview = preset.preview;
  directAccessMode = preset.directAccessMode;
  skipLoadingScreen = preset.skipLoadingScreen;
  showTraits = preset.showTraits;
  fairMode = preset.fairMode;
  mechanicalCheck = preset.mechanicalCheck;

  previewButtons.forEach((b) => {
    const active = b.dataset["previewOpt"] === currentPreview;
    b.classList.toggle("seg-btn--active", active);
    b.setAttribute("aria-pressed", String(active));
  });

  directAccessToggle.checked = directAccessMode;
  skipLoadingToggle.checked = skipLoadingScreen;
  showTraitsToggle.checked = showTraits;
  fairModeToggle.checked = fairMode;
  mechanicalCheckToggle.checked = mechanicalCheck;

  if (preset.codeTab) {
    activateCodeTab(preset.codeTab);
  }

  syncDifficultyUI();
  mountCaptcha();
}

presetButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset["preset"];
    const preset = QUICK_PRESETS.find((p) => p.id === id);
    if (preset) {
      applyPreset(preset);
    }
  });
});

/* =========================================================
   Q&A & ELI5 Section Controls
   ========================================================= */
function initFaqControls(): void {
  const faqGrid = document.getElementById("faq-grid");
  const eli5Btn = document.getElementById("btn-faq-eli5") as HTMLButtonElement | null;
  const toggleAllBtn = document.getElementById("btn-faq-toggle-all") as HTMLButtonElement | null;
  if (!faqGrid || !eli5Btn || !toggleAllBtn) {
    return;
  }

  const items = Array.from(faqGrid.querySelectorAll<HTMLDetailsElement>(".faq-item"));

  const syncToggleAllLabel = (): void => {
    const allOpen = items.length > 0 && items.every((item) => item.open);
    toggleAllBtn.textContent = allOpen ? "Collapse all" : "Expand all";
  };

  eli5Btn.addEventListener("click", () => {
    const nextEli5Only = faqGrid.dataset["eli5Only"] !== "true";
    faqGrid.dataset["eli5Only"] = String(nextEli5Only);
    eli5Btn.setAttribute("aria-pressed", String(nextEli5Only));
    if (nextEli5Only) {
      items.forEach((item) => {
        item.open = true;
      });
      syncToggleAllLabel();
    }
  });

  toggleAllBtn.addEventListener("click", () => {
    const shouldOpen = !items.every((item) => item.open);
    items.forEach((item) => {
      item.open = shouldOpen;
    });
    syncToggleAllLabel();
  });

  items.forEach((item) => {
    item.addEventListener("toggle", syncToggleAllLabel);
  });

  syncToggleAllLabel();
}

initPageTheme();
initStaticCounts();
initFaqControls();
renderQuestionPicker();
activateCodeTab("vanilla");
applyPreset(FAST_PRESET);
