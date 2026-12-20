import { Resvg } from "@resvg/resvg-js";
import type { PostTemplateType } from "../sources/types.js";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTitle(title: string, maxCharsPerLine = 28, maxLines = 3): string[] {
  const words = title.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);

  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, maxCharsPerLine - 1)}…`;
  }
  return lines;
}

/**
 * Generates a crisp branded 1200x630 dark-mode editorial PNG cover card
 * locally using SVG -> Resvg (zero external API keys or font downloads needed).
 */
export function renderCoverCardPng(options: {
  title: string;
  postType: PostTemplateType;
  siteName: string;
  domain: string;
}): Buffer {
  const { title, postType, siteName, domain } = options;
  const lines = wrapTitle(title, 28, 3);
  const badge = escapeXml(postType.toUpperCase());
  const safeSite = escapeXml(siteName);
  const safeDomain = escapeXml(domain.replace(/^https?:\/\//, "").replace(/\/.*$/, ""));

  const gridLines: string[] = [];
  for (let x = 0; x <= 1200; x += 60) {
    gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="630" stroke="#1E293B" stroke-width="1" />`);
  }
  for (let y = 0; y <= 630; y += 60) {
    gridLines.push(`<line x1="0" y1="${y}" x2="1200" y2="${y}" stroke="#1E293B" stroke-width="1" />`);
  }

  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="80" y="${255 + idx * 78}" fill="#E6EDF3" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="60" font-weight="700">${escapeXml(line)}</text>`
    )
    .join("");

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="glow" cx="85%" cy="18%" r="55%">
      <stop offset="0%" stop-color="#0F766E" stop-opacity="0.45" />
      <stop offset="100%" stop-color="#0D1117" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#0D1117" />
  <g opacity="0.55">${gridLines.join("")}</g>
  <rect width="1200" height="630" fill="url(#glow)" />
  <rect x="40" y="40" width="1120" height="550" rx="20" fill="#161B22" fill-opacity="0.72" stroke="#30363D" stroke-width="2" />
  <rect x="80" y="96" width="${Math.max(120, badge.length * 16 + 44)}" height="44" rx="22" fill="#0F766E" fill-opacity="0.22" stroke="#2DD4BF" stroke-width="2" />
  <text x="${80 + Math.max(120, badge.length * 16 + 44) / 2}" y="125" text-anchor="middle" fill="#2DD4BF" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="20" font-weight="700" letter-spacing="2">${badge}</text>
  ${titleSvg}
  <line x1="80" y1="490" x2="1120" y2="490" stroke="#30363D" stroke-width="1.5" />
  <text x="80" y="542" fill="#2DD4BF" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="700">${safeSite}</text>
  <text x="1120" y="542" text-anchor="end" fill="#8B949E" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="24">${safeDomain}</text>
</svg>`;

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1200 },
    font: { loadSystemFonts: true },
  });
  return Buffer.from(resvg.render().asPng());
}
