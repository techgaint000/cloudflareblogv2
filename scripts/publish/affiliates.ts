import type { AffiliateProvider } from "../lib/config.js";

/**
 * Returns false for placeholder domains (example.com, *.example) or non-HTTPS URLs
 * so unconfigured affiliate templates never render live links.
 */
export function isLiveAffiliateUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === "https:" &&
      host !== "example.com" &&
      !host.endsWith(".example.com") &&
      !host.endsWith(".example")
    );
  } catch {
    return false;
  }
}

/**
 * Matches post tags against config/affiliates.json (excluding placeholder URLs)
 * and returns up to `limit` contextual affiliate recommendations.
 */
export function matchAffiliatesByTags(
  postTags: string[],
  providers: AffiliateProvider[],
  limit = 2
): AffiliateProvider[] {
  const tagSet = new Set(postTags.map(t => t.toLowerCase()));
  return providers
    .filter(provider => isLiveAffiliateUrl(provider.url))
    .map(provider => ({
      provider,
      score: provider.tags.filter(t => tagSet.has(t.toLowerCase())).length,
    }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(item => item.provider);
}

/**
 * Formats matched affiliate providers as clean HTML/Markdown callouts with
 * strict `rel="sponsored noopener noreferrer"` attributes when embedded inline.
 */
export function formatAffiliateCallout(providers: AffiliateProvider[]): string {
  const live = providers.filter(p => isLiveAffiliateUrl(p.url));
  if (live.length === 0) return "";
  const items = live.map(
    p =>
      `- **[${p.name}](${p.url})** — ${p.pitch} (<a href="${p.url}" target="_blank" rel="sponsored noopener noreferrer">Check pricing</a>)`
  );
  return `\n\n## Optional Self-Hosting Infrastructure\n\n${items.join("\n")}\n`;
}
