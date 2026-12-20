import type { PostIndexEntry } from "../lib/config.js";

/**
 * Finds 2-4 relevant existing posts by tag overlap and appends a concise
 * "Related Reading" Markdown block if not already linked in the body.
 */
export function injectInternalLinks(
  markdownBody: string,
  currentSlug: string,
  currentTags: string[],
  index: PostIndexEntry[],
  maxLinks = 4
): { markdown: string; injectedSlugs: string[] } {
  const tagSet = new Set(currentTags.map(t => t.toLowerCase()));
  const alreadyLinked = new Set<string>();
  const linkRegex = /\/posts\/([a-z0-9-]+)\/?/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(markdownBody)) !== null) {
    alreadyLinked.add(m[1].toLowerCase());
  }

  const ranked = index
    .filter(
      entry =>
        entry.slug.toLowerCase() !== currentSlug.toLowerCase() &&
        !alreadyLinked.has(entry.slug.toLowerCase())
    )
    .map(entry => {
      const overlap = entry.tags.filter(t => tagSet.has(t.toLowerCase())).length;
      return { entry, overlap };
    })
    .filter(item => item.overlap > 0 || index.length <= maxLinks)
    .sort(
      (a, b) =>
        b.overlap - a.overlap ||
        Date.parse(b.entry.pubDatetime) - Date.parse(a.entry.pubDatetime)
    )
    .slice(0, maxLinks);

  if (ranked.length === 0) {
    return { markdown: markdownBody, injectedSlugs: [] };
  }

  const bullets = ranked.map(
    ({ entry }) => `- [${entry.title}](/posts/${entry.slug}/)`
  );
  const section = `\n\n## Related Reading\n\n${bullets.join("\n")}\n`;

  return {
    markdown: `${markdownBody.trimEnd()}${section}`,
    injectedSlugs: ranked.map(r => r.entry.slug),
  };
}
