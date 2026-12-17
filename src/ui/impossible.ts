import type { ImpossibleFinaleKind } from "../types";

const SVG_NS = "http://www.w3.org/2000/svg";

function monotonicNow(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

export interface ImpossibleFailureDetail {
  classification: string;
  failureReason: string;
  score: number;
  extraTrait: string;
}

export interface ImpossibleRenderContext {
  kind: ImpossibleFinaleKind;
  sliderTarget: number;
  sliderValue: number;
  selectedGridTiles: readonly number[];
  onSliderChange: (value: number) => void;
  onGridToggleTile: (index: number) => void;
  onFail: (detail: ImpossibleFailureDetail, isTrusted: boolean) => void;
  onCancel: () => void;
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

function createCheckIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.6");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "hc-grid-check-icon");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M5 13l4 4L19 7");
  svg.appendChild(path);
  return svg;
}

const INNER_PEACE_TILES: ReadonlyArray<{ label: string; paths: readonly string[] }> = [
  { label: "3% Battery", paths: ["M11 18h22v12H11V18zM33 21h3v6h-3M14 21v6"] },
  { label: "99+ Emails", paths: ["M11 17h26v16H11V17zM11 17l13 10 13-10"] },
  { label: "Monday", paths: ["M13 15h22v20H13V15zM13 21h22M18 12v5M30 12v5M19 28h10"] },
  {
    label: "6:00 AM",
    paths: [
      "M24 26m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0",
      "M24 21v5l3 2M15 15l3-3M33 15l-3-3",
    ],
  },
  { label: "Buffering", paths: ["M24 13a11 11 0 1 1-9.5 5.5", "M14 14v5h5"] },
  { label: "Tangled", paths: ["M12 24c4-9 10 9 14 0s10-9 10 0c0 7-12 9-16 2"] },
  { label: "Empty Fridge", paths: ["M15 11h18v26H15V11zM15 21h18M19 16v2M19 25v4"] },
  { label: "Reply All", paths: ["M19 18l-6 6 6 6M25 18l-6 6 6 6M20 24h14a4 4 0 0 1 4 4v3"] },
  { label: "404 Page", paths: ["M15 12h13l6 6v18H15V12zM20 24l8 8M28 24l-8 8"] },
];

function createGridTileSvg(paths: readonly string[]): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 48 48");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "hc-grid-svg");
  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  }
  return svg;
}

const GASLIGHT_TAUNTS = [
  "Click here to pass",
  "Missed me",
  "Too slow",
  "Almost had it",
  "Still trying?",
  "Open DevTools already",
];

const TERMS_CLAUSES = [
  "By breathing near this browser window, you waive all rights to a reasonable verification flow.",
  "Gravity, Wi-Fi uptime, and emotional stability are provided strictly on an as-is basis.",
  "Scrolling faster than 12 pixels per second constitutes legally binding skimming.",
  "Any resemblance between this CAPTCHA and actual security is purely coincidental.",
  "You hereby acknowledge that Section 9(b) supersedes Section 9(a) except on Tuesdays.",
  "All microwave appliances must disclose their wattage prior to form submission.",
  "Humanity scores may be rounded down at the sole discretion of an under-caffeinated algorithm.",
  "Attempting to reach the bottom of this document creates additional legally binding clauses.",
  "Cookies are not used, though mild existential dread is stored temporarily in RAM.",
  "Sub-clause delta requires nodding solemnly while reading sub-clause gamma.",
  "The Department of Humanity reserves the right to move the passing threshold by 0.1%.",
  "Agreement to this clause automatically enrolls you in reading the next twelve clauses.",
];

/**
 * Computes a 0-100 circularity percentage for a drawn stroke of 2D points.
 */
export function computeCircularity(points: ReadonlyArray<{ x: number; y: number }>): number {
  if (points.length < 8) {
    return 0;
  }

  let sumX = 0;
  let sumY = 0;
  for (const pt of points) {
    sumX += pt.x;
    sumY += pt.y;
  }
  const cx = sumX / points.length;
  const cy = sumY / points.length;

  let sumR = 0;
  const radii: number[] = [];
  for (const pt of points) {
    const r = Math.hypot(pt.x - cx, pt.y - cy);
    radii.push(r);
    sumR += r;
  }
  const meanR = sumR / radii.length;
  if (meanR < 14) {
    return 0;
  }

  let sqErr = 0;
  for (const r of radii) {
    const diff = (r - meanR) / meanR;
    sqErr += diff * diff;
  }
  const rmsError = Math.sqrt(sqErr / radii.length);

  const first = points[0]!;
  const last = points[points.length - 1]!;
  const closureRatio = Math.hypot(last.x - first.x, last.y - first.y) / (2 * meanR);

  const rawScore = 100 * (1 - rmsError * 1.45 - Math.max(0, closureRatio - 0.18) * 0.45);
  return Math.max(0, Math.min(99.6, Math.round(rawScore * 10) / 10));
}

function createCancelButton(onCancel: () => void): HTMLButtonElement {
  const cancelBtn = el("button", "hc-btn hc-btn--ghost", "Cancel");
  cancelBtn.type = "button";
  cancelBtn.dataset["hcAction"] = "cancel";
  cancelBtn.addEventListener("click", onCancel);
  return cancelBtn;
}

function createMetaRow(left: string, right: string): HTMLDivElement {
  const row = el("div", "hc-meta-row");
  row.append(el("span", undefined, left), el("span", undefined, right));
  return row;
}

function createDistortedCardSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 320 92");
  svg.setAttribute("class", "hc-captcha-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Distorted security text reading: ENTER YOUR 16-DIGIT CREDIT CARD + CVV");

  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("width", "320");
  bg.setAttribute("height", "92");
  bg.setAttribute("rx", "8");
  bg.setAttribute("class", "hc-captcha-svg-bg");
  svg.appendChild(bg);

  const noisePaths = [
    "M8 22 Q 80 6, 160 28 T 312 18",
    "M6 52 Q 95 72, 185 44 T 314 60",
    "M12 78 Q 110 56, 210 80 T 308 72",
    "M30 8 L 62 84",
    "M148 6 L 130 86",
    "M258 8 L 284 84",
  ];
  for (const d of noisePaths) {
    const line = document.createElementNS(SVG_NS, "path");
    line.setAttribute("d", d);
    line.setAttribute("fill", "none");
    line.setAttribute("class", "hc-captcha-svg-noise");
    svg.appendChild(line);
  }

  const line1 = document.createElementNS(SVG_NS, "text");
  line1.setAttribute("x", "160");
  line1.setAttribute("y", "38");
  line1.setAttribute("text-anchor", "middle");
  line1.setAttribute("transform", "rotate(-2.2 160 38) skewX(-8)");
  line1.setAttribute("class", "hc-captcha-svg-text");
  line1.textContent = "ENTER YOUR 16-DIGIT";

  const line2 = document.createElementNS(SVG_NS, "text");
  line2.setAttribute("x", "160");
  line2.setAttribute("y", "68");
  line2.setAttribute("text-anchor", "middle");
  line2.setAttribute("transform", "rotate(1.8 160 68) skewX(9)");
  line2.setAttribute("class", "hc-captcha-svg-text hc-captcha-svg-text--accent");
  line2.textContent = "CREDIT CARD + CVV";

  svg.append(line1, line2);
  return svg;
}

function renderGaslightBox(body: HTMLElement, ctx: ImpossibleRenderContext): () => void {
  body.append(
    createMetaRow("Instant Verification", "Final Step"),
    el("p", "hc-prompt", "Simply click the button below to verify your humanity."),
  );

  const arena = el("div", "hc-gaslight-arena");
  const btn = el("button", "hc-btn hc-btn--primary hc-gaslight-btn", GASLIGHT_TAUNTS[0]);
  btn.type = "button";
  btn.tabIndex = -1;
  btn.dataset["hcGaslightBtn"] = "true";

  // Starting position in arena (%)
  let posX = 50;
  let posY = 50;
  let dodges = 0;

  const applyPos = () => {
    btn.style.left = `${posX}%`;
    btn.style.top = `${posY}%`;
  };
  applyPos();

  const status = el(
    "div",
    "hc-status-hint",
    "Keyboard shortcuts disabled · Direct pointer click required",
  );

  const dodgeAway = (clientX?: number, clientY?: number) => {
    dodges += 1;
    const spots: Array<[number, number]> = [
      [22, 24],
      [78, 24],
      [22, 76],
      [78, 76],
      [50, 22],
      [50, 78],
    ];

    let chosen = spots[dodges % spots.length]!;
    if (clientX !== undefined && clientY !== undefined) {
      const rect = arena.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const relX = ((clientX - rect.left) / rect.width) * 100;
        const relY = ((clientY - rect.top) / rect.height) * 100;
        let bestDist = -1;
        for (const spot of spots) {
          const sameAsCurrent = Math.abs(spot[0] - posX) < 8 && Math.abs(spot[1] - posY) < 8;
          if (sameAsCurrent) continue;
          const dist = Math.hypot(spot[0] - relX, spot[1] - relY);
          if (dist > bestDist) {
            bestDist = dist;
            chosen = spot;
          }
        }
      }
    }

    posX = chosen[0];
    posY = chosen[1];
    applyPos();
    btn.textContent = GASLIGHT_TAUNTS[Math.min(dodges, GASLIGHT_TAUNTS.length - 1)]!;
    status.textContent = `Dodges: ${dodges} · Still chasing a moving rectangle.`;
  };

  btn.addEventListener("pointerenter", (event) => {
    dodgeAway(event.clientX, event.clientY);
  });
  btn.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") {
      event.preventDefault();
      dodgeAway(event.clientX, event.clientY);
    }
  });
  btn.addEventListener("focus", () => {
    btn.blur();
  });
  btn.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
    }
  });
  btn.addEventListener("click", (event) => {
    // Anyone who manages to click an endlessly dodging, non-focusable button gets roasted
    ctx.onFail(
      {
        classification: "Certified Script Kiddie",
        failureReason:
          "Nice DevTools skills, script kiddie. Inspecting elements to click an unclickable button does not make you human.",
        score: 0.0,
        extraTrait: "Used DevTools like a certified script kiddie",
      },
      event.isTrusted,
    );
  });

  arena.appendChild(btn);

  const actions = el("div", "hc-actions");
  const giveUpBtn = el("button", "hc-btn", "Give Up");
  giveUpBtn.type = "button";
  giveUpBtn.dataset["hcAction"] = "gaslight-giveup";
  giveUpBtn.addEventListener("click", (event) => {
    ctx.onFail(
      {
        classification: "Defeated by a Rectangle",
        failureReason: "You surrendered to a moving button. Humans are supposed to be apex predators.",
        score: 11.4,
        extraTrait: "Lost a standoff against CSS positioning",
      },
      event.isTrusted,
    );
  });

  actions.append(createCancelButton(ctx.onCancel), giveUpBtn);
  body.append(arena, status, actions);
  return () => {};
}

function renderDoNotClick(body: HTMLElement, ctx: ImpossibleRenderContext): () => void {
  const DURATION_MS = 5000;
  const startedAt = monotonicNow();
  let settled = false;

  body.append(
    createMetaRow("Impulse Control Audit", "Final Step"),
    el("p", "hc-prompt", "Prove human self-control by NOT clicking the button for 5.0 seconds."),
  );

  const panel = el("div", "hc-dnc-panel");
  const timerBadge = el("span", "hc-dnc-timer", "5.0s remaining");
  timerBadge.dataset["hcDncTimer"] = "true";

  const redBtn = el("button", "hc-dnc-btn", "DO NOT CLICK");
  redBtn.type = "button";
  redBtn.dataset["hcAction"] = "do-not-click-btn";

  const barTrack = el("div", "hc-dnc-track");
  const barFill = el("div", "hc-dnc-fill");
  barTrack.appendChild(barFill);

  panel.append(timerBadge, redBtn, barTrack);

  let timer: ReturnType<typeof setInterval> | null = null;
  const stopTimer = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  redBtn.addEventListener("click", (event) => {
    if (settled) return;
    settled = true;
    stopTimer();
    const lasted = Math.max(0.1, (monotonicNow() - startedAt) / 1000).toFixed(1);
    ctx.onFail(
      {
        classification: "Impulsive Human",
        failureReason: `You lasted ${lasted}s before pressing the big red button. Zero impulse control.`,
        score: 4.2,
        extraTrait: `Pressed DO NOT CLICK after ${lasted}s`,
      },
      event.isTrusted,
    );
  });

  timer = setInterval(() => {
    if (settled) return;
    const elapsed = monotonicNow() - startedAt;
    const remaining = Math.max(0, (DURATION_MS - elapsed) / 1000);
    const pct = Math.min(100, (elapsed / DURATION_MS) * 100);
    timerBadge.textContent = `${remaining.toFixed(1)}s remaining`;
    barFill.style.width = `${pct.toFixed(1)}%`;

    if (elapsed >= DURATION_MS) {
      settled = true;
      stopTimer();
      ctx.onFail(
        {
          classification: "Idle Automation Script",
          failureReason: "Zero activity for 5.0 full seconds. Idle bot script detected.",
          score: 9.8,
          extraTrait: "Sat motionless staring at a red button for 5 seconds",
        },
        true,
      );
    }
  }, 50);

  const actions = el("div", "hc-actions");
  actions.appendChild(createCancelButton(ctx.onCancel));
  body.append(panel, actions);
  return stopTimer;
}

function renderStopwatch(body: HTMLElement, ctx: ImpossibleRenderContext): () => void {
  const MAX_TRIES = 3;
  let triesUsed = 0;
  let running = false;
  let runStartedAt = 0;
  let timer: ReturnType<typeof setInterval> | null = null;

  const stopTimer = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  body.append(
    createMetaRow("Reflex Verification", "Final Step"),
    el("p", "hc-prompt", "Start the stopwatch and stop it at exactly 1.000s. You get 3 tries."),
  );

  const card = el("div", "hc-stopwatch-card");
  const topRow = el("div", "hc-slider-readout");
  const targetLabel = el("span", "hc-slider-target", "Target: 1.000s");
  const tryBadge = el("span", "hc-stamp", "TRY 1 OF 3");
  tryBadge.dataset["hcStopwatchTries"] = "true";
  topRow.append(targetLabel, tryBadge);

  const readout = el("div", "hc-stopwatch-time", "0.000s");
  readout.dataset["hcStopwatchReadout"] = "true";

  const toggleBtn = el("button", "hc-btn hc-btn--primary hc-stopwatch-btn", "Start Timer");
  toggleBtn.type = "button";
  toggleBtn.dataset["hcAction"] = "stopwatch-toggle";

  const missNotice = el("p", "hc-hold-warn");
  missNotice.setAttribute("role", "alert");
  missNotice.hidden = true;

  card.append(topRow, readout, toggleBtn);

  toggleBtn.addEventListener("click", (event) => {
    if (!running) {
      running = true;
      runStartedAt = monotonicNow();
      missNotice.hidden = true;
      toggleBtn.textContent = "Stop at 1.000s";
      readout.textContent = "0.000s";

      stopTimer();
      timer = setInterval(() => {
        const elapsed = Math.max(0, Math.round(monotonicNow() - runStartedAt));
        readout.textContent = `${(elapsed / 1000).toFixed(3)}s`;
      }, 16);
      return;
    }

    running = false;
    stopTimer();
    const elapsedMs = Math.max(0, Math.round(monotonicNow() - runStartedAt));
    const formatted = (elapsedMs / 1000).toFixed(3);
    readout.textContent = `${formatted}s`;

    if (formatted === "1.000") {
      ctx.onFail(
        {
          classification: "Blatant Macro Script",
          failureReason: "Stopped at 1.000s on the exact millisecond. Blatant automation macro.",
          score: 0.2,
          extraTrait: "Stopped a timer on the exact millisecond",
        },
        event.isTrusted,
      );
      return;
    }

    triesUsed += 1;
    const diffMs = Math.abs(elapsedMs - 1000);
    if (triesUsed >= MAX_TRIES) {
      ctx.onFail(
        {
          classification: "Sluggish Reflexes",
          failureReason: `3 tries and you still missed 1.000s (last attempt: ${formatted}s, off by ${diffMs}ms).`,
          score: 13.5,
          extraTrait: `Missed 1.000s three consecutive times (off by ${diffMs}ms)`,
        },
        event.isTrusted,
      );
      return;
    }

    const left = MAX_TRIES - triesUsed;
    tryBadge.textContent = `TRY ${triesUsed + 1} OF ${MAX_TRIES}`;
    toggleBtn.textContent = "Try Again";
    missNotice.textContent = `Try ${triesUsed}: stopped at ${formatted}s (off by ${diffMs}ms). ${left} ${left === 1 ? "try" : "tries"} left.`;
    missNotice.hidden = false;
  });

  const actions = el("div", "hc-actions");
  actions.appendChild(createCancelButton(ctx.onCancel));
  body.append(card, missNotice, actions);
  return stopTimer;
}

function renderPerfectCircle(body: HTMLElement, ctx: ImpossibleRenderContext): () => void {
  body.append(
    createMetaRow("Geometry Audit", "Final Step"),
    el("p", "hc-prompt", "Draw a circle with at least 99.9% geometric accuracy."),
  );

  const padWrap = el("div", "hc-circle-wrap");
  const canvas = el("canvas", "hc-circle-canvas");
  canvas.width = 320;
  canvas.height = 172;
  canvas.dataset["hcCircleCanvas"] = "true";
  canvas.setAttribute("aria-label", "Circle drawing pad");

  const status = el("div", "hc-status-hint", "Draw one continuous circle inside the box");

  const points: Array<{ x: number; y: number }> = [];
  let drawing = false;
  const isJsdom = typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
  const ctx2d =
    !isJsdom && typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;

  const drawGuide = () => {
    if (!ctx2d) return;
    ctx2d.clearRect(0, 0, canvas.width, canvas.height);
    ctx2d.save();
    ctx2d.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx2d.setLineDash([4, 4]);
    ctx2d.lineWidth = 1;
    ctx2d.beginPath();
    ctx2d.moveTo(canvas.width / 2, 18);
    ctx2d.lineTo(canvas.width / 2, canvas.height - 18);
    ctx2d.moveTo(40, canvas.height / 2);
    ctx2d.lineTo(canvas.width - 40, canvas.height / 2);
    ctx2d.stroke();
    ctx2d.restore();
  };
  drawGuide();

  const getPoint = (event: PointerEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    drawing = true;
    points.length = 0;
    drawGuide();
    const pt = getPoint(event);
    points.push(pt);
    if (ctx2d) {
      ctx2d.strokeStyle = "#3b82f6";
      ctx2d.lineWidth = 3;
      ctx2d.lineCap = "round";
      ctx2d.lineJoin = "round";
      ctx2d.beginPath();
      ctx2d.moveTo(pt.x, pt.y);
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!drawing) return;
    const pt = getPoint(event);
    points.push(pt);
    if (ctx2d) {
      ctx2d.lineTo(pt.x, pt.y);
      ctx2d.stroke();
    }
  });

  const finishStroke = () => {
    if (!drawing) return;
    drawing = false;
    if (points.length >= 8) {
      const score = computeCircularity(points);
      status.textContent = `Measured circularity: ${score.toFixed(1)}% (Required: 99.9%)`;
    }
  };
  canvas.addEventListener("pointerup", finishStroke);
  canvas.addEventListener("pointerleave", finishStroke);
  canvas.addEventListener("pointercancel", finishStroke);

  padWrap.appendChild(canvas);

  const actions = el("div", "hc-actions");
  const left = el("div", "hc-actions-group");
  const clearBtn = el("button", "hc-btn", "Clear");
  clearBtn.type = "button";
  clearBtn.dataset["hcAction"] = "circle-clear";
  clearBtn.addEventListener("click", () => {
    points.length = 0;
    drawGuide();
    status.textContent = "Draw one continuous circle inside the box";
  });
  left.append(createCancelButton(ctx.onCancel), clearBtn);

  const evalBtn = el("button", "hc-btn hc-btn--primary", "Evaluate Circle");
  evalBtn.type = "button";
  evalBtn.dataset["hcAction"] = "circle-submit";
  evalBtn.addEventListener("click", (event) => {
    const score = computeCircularity(points);
    if (score === 0) {
      ctx.onFail(
        {
          classification: "Modern Art Enthusiast",
          failureReason: "That is a smudge, not a circle. Required: 99.9% geometric accuracy.",
          score: 5.6,
          extraTrait: "Submitted abstract art to a geometry check",
        },
        event.isTrusted,
      );
      return;
    }

    if (score >= 90) {
      ctx.onFail(
        {
          classification: "CNC Machine",
          failureReason: `Circularity: ${score.toFixed(1)}%. Too round. Obviously a compass or CNC machine.`,
          score: 3.1,
          extraTrait: `Drew a suspiciously neat ${score.toFixed(1)}% circle`,
        },
        event.isTrusted,
      );
      return;
    }

    ctx.onFail(
      {
        classification: "Geometrically Challenged",
        failureReason: `Circularity: ${score.toFixed(1)}%. Required: 99.9%. Unacceptable geometry.`,
        score: 19.6,
        extraTrait: `Failed circularity audit at ${score.toFixed(1)}%`,
      },
      event.isTrusted,
    );
  });

  actions.append(left, evalBtn);
  body.append(padWrap, status, actions);
  return () => {};
}

function renderCreditCardText(body: HTMLElement, ctx: ImpossibleRenderContext): () => void {
  body.append(
    createMetaRow("Text Verification", "Final Step"),
    el("p", "hc-prompt", "Follow the instructions shown in the security image below."),
    createDistortedCardSvg(),
  );

  const input = el("input", "hc-text-input");
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.placeholder = "Type what the image asks...";
  input.dataset["hcOwnInput"] = "true";
  input.dataset["hcCardInput"] = "true";
  input.setAttribute("aria-label", "Security text response");

  const submit = (isTrusted: boolean) => {
    // Privacy guarantee: never retain, store, log, or echo any entered value
    const enteredSomething = input.value.trim().length > 0;
    input.value = "";

    if (enteredSomething) {
      ctx.onFail(
        {
          classification: "Extremely Gullible Human",
          failureReason:
            "Never type card details into a random CAPTCHA. Nothing was saved, and you still failed.",
          score: 1.2,
          extraTrait: "Almost handed payment details to a CAPTCHA",
        },
        isTrusted,
      );
      return;
    }

    ctx.onFail(
      {
        classification: "Suspiciously Cautious",
        failureReason: "Refused to cooperate with totally normal verification instructions. Access denied.",
        score: 12.7,
        extraTrait: "Refused to enter credit card details into a CAPTCHA",
      },
      isTrusted,
    );
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submit(event.isTrusted);
    }
  });

  const actions = el("div", "hc-actions");
  const left = el("div", "hc-actions-group");
  const refuseBtn = el("button", "hc-btn", "Refuse");
  refuseBtn.type = "button";
  refuseBtn.dataset["hcAction"] = "card-refuse";
  refuseBtn.addEventListener("click", (event) => {
    input.value = "";
    submit(event.isTrusted);
  });
  left.append(createCancelButton(ctx.onCancel), refuseBtn);

  const verifyBtn = el("button", "hc-btn hc-btn--primary", "Verify");
  verifyBtn.type = "button";
  verifyBtn.dataset["hcAction"] = "card-submit";
  verifyBtn.addEventListener("click", (event) => submit(event.isTrusted));

  actions.append(left, verifyBtn);
  body.append(
    input,
    el("div", "hc-status-hint", "Nothing typed here is ever stored, logged, or transmitted."),
    actions,
  );
  return () => {
    input.value = "";
  };
}

function renderInfiniteTerms(body: HTMLElement, ctx: ImpossibleRenderContext): () => void {
  body.append(
    createMetaRow("Legal Compliance", "Final Step"),
    el("p", "hc-prompt", "Scroll all the way to the bottom of our Terms to prove you read them."),
  );

  let clauseCount = 0;
  const metaBar = el("div", "hc-slider-readout");
  const clauseCounter = el("span", "hc-slider-target", "Clauses loaded: 12 of ∞");
  const pctBadge = el("span", "hc-stamp", "0.01% READ");
  metaBar.append(clauseCounter, pctBadge);

  const box = el("div", "hc-terms-box");
  box.tabIndex = 0;
  box.dataset["hcTermsBox"] = "true";
  box.setAttribute("aria-label", "Infinite Terms of Service");

  const appendBatch = (count: number) => {
    for (let i = 0; i < count; i += 1) {
      clauseCount += 1;
      const text = TERMS_CLAUSES[(clauseCount - 1) % TERMS_CLAUSES.length]!;
      const p = el("p", "hc-terms-clause");
      const num = el("strong", undefined, `Section ${clauseCount}: `);
      p.append(num, document.createTextNode(text));
      box.appendChild(p);
    }
    // Keep DOM node count bounded even if user scrolls endlessly
    while (box.childElementCount > 180) {
      box.firstElementChild?.remove();
    }
    clauseCounter.textContent = `Clauses loaded: ${clauseCount} of ∞`;
    const fakePct = Math.min(0.99, clauseCount * 0.001 + 0.01).toFixed(2);
    pctBadge.textContent = `${fakePct}% READ`;
  };

  appendBatch(12);

  box.addEventListener("scroll", () => {
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 48) {
      appendBatch(8);
    }
  });

  const actions = el("div", "hc-actions");
  const acceptBtn = el("button", "hc-btn hc-btn--primary", "I Read Every Word");
  acceptBtn.type = "button";
  acceptBtn.dataset["hcAction"] = "terms-accept";
  acceptBtn.addEventListener("click", (event) => {
    ctx.onFail(
      {
        classification: "Non-Compliant Skimmer",
        failureReason: `You stopped at Section ${clauseCount} of ∞. You clearly skipped Section ${clauseCount + 412}(b).`,
        score: 15.3,
        extraTrait: `Claimed to finish reading infinite Terms at Section ${clauseCount}`,
      },
      event.isTrusted,
    );
  });

  actions.append(createCancelButton(ctx.onCancel), acceptBtn);
  body.append(metaBar, box, actions);
  return () => {};
}

function renderAudioCaptcha(body: HTMLElement, ctx: ImpossibleRenderContext): () => void {
  body.append(
    createMetaRow("Audio Verification", "Final Step"),
    el("p", "hc-prompt", "Play the clip and enter the 6-digit code whispered in the audio."),
  );

  let audioCtx: AudioContext | null = null;
  let playingTimer: ReturnType<typeof setTimeout> | null = null;

  const stopAudio = () => {
    if (playingTimer !== null) {
      clearTimeout(playingTimer);
      playingTimer = null;
    }
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  };

  const player = el("div", "hc-audio-box");
  const playBtn = el("button", "hc-btn", "Play Audio");
  playBtn.type = "button";
  playBtn.dataset["hcAction"] = "audio-play";

  const bars = el("div", "hc-audio-bars");
  bars.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 5; i += 1) {
    bars.appendChild(el("span", "hc-audio-bar"));
  }

  const caption = el("span", "hc-audio-caption", "Ready · 0:01");
  caption.dataset["hcAudioCaption"] = "true";

  playBtn.addEventListener("click", () => {
    stopAudio();
    bars.classList.add("hc-audio-bars--playing");
    caption.textContent = "Playing: [440Hz dial tone]";

    try {
      const Ctor =
        globalThis.AudioContext ??
        (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        audioCtx = new Ctor();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.value = 440;
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.85);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.85);
      }
    } catch {
      // Safe fallback in muted or non-audio environments
    }

    playingTimer = setTimeout(() => {
      bars.classList.remove("hc-audio-bars--playing");
      caption.textContent = "Playback complete · [faint existential hum]";
      stopAudio();
    }, 900);
  });

  player.append(playBtn, bars, caption);

  const input = el("input", "hc-text-input");
  input.type = "text";
  input.autocomplete = "off";
  input.placeholder = "Enter 6-digit audio code...";
  input.dataset["hcOwnInput"] = "true";
  input.dataset["hcAudioInput"] = "true";
  input.setAttribute("aria-label", "Audio verification code");

  const submit = (isTrusted: boolean) => {
    stopAudio();
    const entered = input.value.trim();
    if (entered.length > 0) {
      ctx.onFail(
        {
          classification: "Auditory Hallucinator",
          failureReason: "Incorrect. That was a 440Hz dial tone. There were no digits.",
          score: 7.4,
          extraTrait: "Heard numbers inside a plain 440Hz beep",
        },
        isTrusted,
      );
      return;
    }

    ctx.onFail(
      {
        classification: "Audio Non-Compliance",
        failureReason: "You submitted silence. Even robots guess at least one digit.",
        score: 10.1,
        extraTrait: "Refused to hallucinate digits from a dial tone",
      },
      isTrusted,
    );
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submit(event.isTrusted);
    }
  });

  const actions = el("div", "hc-actions");
  const verifyBtn = el("button", "hc-btn hc-btn--primary", "Verify Audio");
  verifyBtn.type = "button";
  verifyBtn.dataset["hcAction"] = "audio-submit";
  verifyBtn.addEventListener("click", (event) => submit(event.isTrusted));

  actions.append(createCancelButton(ctx.onCancel), verifyBtn);
  body.append(player, input, actions);
  return stopAudio;
}

function renderPrecisionSlider(body: HTMLElement, ctx: ImpossibleRenderContext): () => void {
  const targetText = `${ctx.sliderTarget.toFixed(2)}%`;
  body.append(
    createMetaRow("Motor Calibration", "Final Step"),
    el(
      "p",
      "hc-prompt",
      `Set the calibration slider to exactly ${targetText} to confirm human fine motor control.`,
    ),
  );

  const sliderCard = el("div", "hc-slider-card");
  const readoutRow = el("div", "hc-slider-readout");
  const targetBadge = el("span", "hc-slider-target", `Target: ${targetText}`);
  const currentReadout = el("span", "hc-slider-value", `${ctx.sliderValue.toFixed(2)}%`);
  currentReadout.dataset["hcSliderValue"] = "true";
  readoutRow.append(targetBadge, currentReadout);

  const range = el("input", "hc-slider-input");
  range.type = "range";
  range.min = "0";
  range.max = "100";
  range.step = "0.5";
  range.value = String(ctx.sliderValue);
  range.dataset["hcOwnInput"] = "true";
  range.dataset["hcSlider"] = "true";
  range.setAttribute("aria-label", `Calibration slider, target ${targetText}`);

  range.addEventListener("input", () => {
    const val = Number(range.value);
    currentReadout.textContent = `${val.toFixed(2)}%`;
    ctx.onSliderChange(val);
  });

  const confirm = (isTrusted: boolean) => {
    const val = Number(range.value);
    const diff = Math.abs(val - ctx.sliderTarget).toFixed(2);
    ctx.onFail(
      {
        classification: "Uncalibrated Organism",
        failureReason: `You selected ${val.toFixed(2)}% (off by ${diff}%). Humans are far more precise than this.`,
        score: 14.2,
        extraTrait: `Missed ${targetText} target by ${diff}%`,
      },
      isTrusted,
    );
  };

  range.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      confirm(event.isTrusted);
    }
  });

  const scaleRow = el("div", "hc-slider-scale");
  scaleRow.append(
    el("span", undefined, "0.00%"),
    el("span", undefined, "50.00%"),
    el("span", undefined, "100.00%"),
  );
  sliderCard.append(readoutRow, range, scaleRow);

  const actions = el("div", "hc-actions");
  const confirmBtn = el("button", "hc-btn hc-btn--primary", "Confirm Calibration");
  confirmBtn.type = "button";
  confirmBtn.dataset["hcAction"] = "slider-confirm";
  confirmBtn.addEventListener("click", (event) => confirm(event.isTrusted));

  actions.append(createCancelButton(ctx.onCancel), confirmBtn);
  body.append(
    sliderCard,
    el("div", "hc-kbd-hint", "Drag slider or use arrow keys · Precision tolerance: ±0.00%"),
    actions,
  );
  return () => {};
}

function renderInnerPeaceGrid(body: HTMLElement, ctx: ImpossibleRenderContext): () => void {
  const banner = el("div", "hc-grid-banner");
  banner.append(
    el("span", "hc-grid-eyebrow", "Select all squares with"),
    el("strong", "hc-grid-subject", "inner peace"),
    el("span", "hc-grid-sub", "Click verify once there are none left."),
  );

  const grid = el("div", "hc-grid");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Select all squares with inner peace");

  INNER_PEACE_TILES.forEach((tile, index) => {
    const selected = ctx.selectedGridTiles.includes(index);
    const tileBtn = el(
      "button",
      selected ? "hc-grid-tile hc-grid-tile--selected" : "hc-grid-tile",
    );
    tileBtn.type = "button";
    tileBtn.setAttribute("role", "checkbox");
    tileBtn.setAttribute("aria-checked", String(selected));
    tileBtn.dataset["hcGridTile"] = String(index);

    const badge = el("span", "hc-grid-check");
    badge.setAttribute("aria-hidden", "true");
    if (selected) {
      badge.appendChild(createCheckIcon());
    }

    tileBtn.append(
      badge,
      createGridTileSvg(tile.paths),
      el("span", "hc-grid-caption", tile.label),
    );
    tileBtn.addEventListener("click", () => ctx.onGridToggleTile(index));
    grid.appendChild(tileBtn);
  });

  const actions = el("div", "hc-actions");
  const verifyBtn = el(
    "button",
    "hc-btn hc-btn--primary",
    ctx.selectedGridTiles.length === 0 ? "Skip" : "Verify Selection",
  );
  verifyBtn.type = "button";
  verifyBtn.dataset["hcAction"] = "grid-submit";
  verifyBtn.addEventListener("click", (event) => {
    const count = ctx.selectedGridTiles.length;
    const failureReason =
      count === 0
        ? "You skipped visual inspection. Classic blind scraper behavior."
        : count >= 9
          ? "Selecting every tile is not how inner peace works."
          : "Missed 1 square (Tile 10 of 9).";

    ctx.onFail(
      {
        classification: "Visually Compromised",
        failureReason,
        score: 16.4,
        extraTrait: "Failed a 3x3 visual grid containing zero inner peace",
      },
      event.isTrusted,
    );
  });

  actions.append(createCancelButton(ctx.onCancel), verifyBtn);
  body.append(banner, grid, actions);
  return () => {};
}

export function renderImpossibleChallenge(
  body: HTMLElement,
  ctx: ImpossibleRenderContext,
): () => void {
  switch (ctx.kind) {
    case "gaslight-box":
      return renderGaslightBox(body, ctx);
    case "do-not-click":
      return renderDoNotClick(body, ctx);
    case "stopwatch":
      return renderStopwatch(body, ctx);
    case "perfect-circle":
      return renderPerfectCircle(body, ctx);
    case "credit-card-text":
      return renderCreditCardText(body, ctx);
    case "infinite-terms":
      return renderInfiniteTerms(body, ctx);
    case "audio-captcha":
      return renderAudioCaptcha(body, ctx);
    case "precision-slider":
      return renderPrecisionSlider(body, ctx);
    case "impossible-grid":
      return renderInnerPeaceGrid(body, ctx);
    default:
      return () => {};
  }
}
