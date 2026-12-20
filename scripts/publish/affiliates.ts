import type { AffiliateProvider } from "../lib/config.js";

/**
 * Matches post tags against config/affiliates.json and returns up to `limit`
 * contextual affiliate recommendations. Note: the Astro post page renders
 * these automatically as AffiliateCard components when `hasAffiliates: true`.
 */
export function matchAffiliatesByTags(
  postTags: string[],
  providers: AffiliateProvider[],
  limit = 2
): AffiliateProvider[] {
  const tagSet = new Set(postTags.map(t => t.toLowerCase()));
  return providers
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
  if (providers.length === 0) return "";
  const items = providers.map(
    p =>
      `- **[${p.name}](${p.url})** — ${p.pitch} (<a href="${p.url}" target="_blank" rel="sponsored noopener noreferrer">Check pricing</a>)`
  );
  return `\n\n## Optional Self-Hosting Infrastructure\n\n${items.join("\n")}\n`;
}
