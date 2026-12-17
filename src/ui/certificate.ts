import type { AccentColor, HumanCaptchaResult } from "../types";

const ACCENT_PALETTES: Record<AccentColor, { start: string; end: string; soft: string }> = {
  blue: { start: "#1d4ed8", end: "#2563eb", soft: "#eff6ff" },
  black: { start: "#0f172a", end: "#334155", soft: "#f1f5f9" },
  red: { start: "#b91c1c", end: "#dc2626", soft: "#fef2f2" },
  green: { start: "#047857", end: "#10b981", soft: "#ecfdf5" },
  pink: { start: "#be185d", end: "#ec4899", soft: "#fdf2f8" },
  cyan: { start: "#0e7490", end: "#06b6d4", soft: "#ecfeff" },
  orange: { start: "#c2410c", end: "#f97316", soft: "#fff7ed" },
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncateText(value: string, maxLen: number): string {
  const clean = value.trim();
  if (clean.length <= maxLen) {
    return clean;
  }
  return `${clean.slice(0, maxLen - 3)}...`;
}

/**
 * Generates a standalone, print-sharp SVG "Certificate of Humanity" for a verified result.
 * Never embeds verification tokens or sensitive data.
 */
export function generateCertificateSvg(
  result: HumanCaptchaResult,
  accentColor: AccentColor = "blue",
): string {
  const palette = ACCENT_PALETTES[accentColor] ?? ACCENT_PALETTES.blue;
  const classification = escapeXml(truncateText(result.classification || "Certified Human", 44));
  const scoreText = `${Math.max(0, Math.min(100, result.humanityScore)).toFixed(1)}%`;
  const difficultyLabel = escapeXml(result.difficulty.toUpperCase());
  const attemptsLabel = `ATTEMPT #${Math.max(1, Math.floor(result.attempts || 1))}`;
  const dateIso = result.verifiedAt ? result.verifiedAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const safeDate = escapeXml(dateIso);

  const rawTraits =
    result.traits.length > 0 ? result.traits : ["Statistically acceptable human behavior"];
  const traits = rawTraits.slice(0, 4).map((t) => escapeXml(truncateText(t, 56)));
  const traitsMarkup = traits
    .map(
      (trait, idx) =>
        `  <text x="92" y="${336 + idx * 24}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13.5" fill="#334155">• ${trait}</text>`,
    )
    .join("\n");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520" role="img" aria-label="Certificate of Humanity - ${classification}">`,
    `  <defs>`,
    `    <linearGradient id="hcCertHeader" x1="0" y1="0" x2="1" y2="1">`,
    `      <stop offset="0%" stop-color="${palette.start}"/>`,
    `      <stop offset="100%" stop-color="${palette.end}"/>`,
    `    </linearGradient>`,
    `  </defs>`,
    `  <rect width="800" height="520" rx="18" fill="#ffffff"/>`,
    `  <rect x="14" y="14" width="772" height="492" rx="12" fill="none" stroke="#cbd5e1" stroke-width="2"/>`,
    `  <rect x="22" y="22" width="756" height="476" rx="8" fill="none" stroke="${palette.end}" stroke-opacity="0.28" stroke-width="1"/>`,
    `  <rect x="22" y="22" width="756" height="92" rx="8" fill="url(#hcCertHeader)"/>`,
    `  <rect x="22" y="96" width="756" height="18" fill="url(#hcCertHeader)"/>`,
    `  <g transform="translate(50, 42) scale(0.82)">`,
    `    <path d="M32 4C31.3 4 30.7 4.1 30.1 4.3L13.2 10.6C11.2 11.3 10 13.2 10 15.3V30C10 44.4 19.5 54.2 30.6 59.3C31.5 59.7 32.5 59.7 33.4 59.3C44.5 54.2 54 44.4 54 30V15.3C54 13.2 52.8 11.3 50.8 10.6L33.9 4.3C33.3 4.1 32.7 4 32 4Z" fill="#ffffff" fill-opacity="0.2"/>`,
    `    <path d="M19 32.5V27.5C19 20.3 24.8 14.5 32 14.5C39.2 14.5 45 20.3 45 27.5V30.5" fill="none" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>`,
    `    <path d="M26.8 44.8L32 49.8L44.5 37.3" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
    `  </g>`,
    `  <text x="114" y="64" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" letter-spacing="2.2" fill="#e2e8f0">DEPARTMENT OF HUMANITY</text>`,
    `  <text x="114" y="92" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="26" font-weight="800" fill="#ffffff">Certificate of Humanity</text>`,
    `  <rect x="610" y="50" width="140" height="34" rx="17" fill="#ffffff" fill-opacity="0.18"/>`,
    `  <text x="680" y="72" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" fill="#ffffff">${scoreText} HUMAN</text>`,
    `  <text x="400" y="156" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" letter-spacing="1.8" fill="#64748b">THIS DOCUMENT OFFICIALLY DECLARES THE BEARER</text>`,
    `  <text x="400" y="204" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="34" font-weight="800" fill="#0f172a">${classification}</text>`,
    `  <rect x="242" y="224" width="316" height="30" rx="15" fill="${palette.soft}" stroke="${palette.end}" stroke-opacity="0.35"/>`,
    `  <text x="400" y="244" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="700" fill="${palette.start}">${difficultyLabel} DIFFICULTY · ${attemptsLabel} · ${safeDate}</text>`,
    `  <rect x="68" y="276" width="470" height="156" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>`,
    `  <text x="92" y="306" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11.5" font-weight="700" letter-spacing="1.2" fill="#64748b">OBSERVED HUMAN CHARACTERISTICS</text>`,
    traitsMarkup,
    `  <g transform="translate(648, 354)">`,
    `    <circle cx="0" cy="0" r="64" fill="#ecfdf5" stroke="#10b981" stroke-width="3"/>`,
    `    <circle cx="0" cy="0" r="54" fill="none" stroke="#10b981" stroke-width="1.2" stroke-dasharray="4 3"/>`,
    `    <path d="M-16 -2 L-4 10 L18 -14" fill="none" stroke="#059669" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    `    <text x="0" y="34" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" font-weight="800" letter-spacing="1.2" fill="#047857">VERIFIED</text>`,
    `  </g>`,
    `  <line x1="68" y1="454" x2="732" y2="454" stroke="#e2e8f0"/>`,
    `  <text x="68" y="478" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11.5" fill="#64748b">Signed: Unqualified Algorithm v1.1 · HumanCAPTCHA</text>`,
    `  <text x="732" y="478" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11.5" fill="#64748b">Department of Humanity · Official Record</text>`,
    `</svg>`,
  ].join("\n");
}

/**
 * Triggers a browser file download for a verified HumanCAPTCHA Certificate of Humanity (.svg).
 */
export function downloadCertificateSvg(
  result: HumanCaptchaResult,
  accentColor: AccentColor = "blue",
): boolean {
  if (
    !result.verified ||
    typeof document === "undefined" ||
    typeof Blob === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return false;
  }

  const svg = generateCertificateSvg(result, accentColor);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "human-captcha-certificate.svg";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return true;
}
