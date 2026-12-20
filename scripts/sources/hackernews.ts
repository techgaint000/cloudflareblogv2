import { z } from "zod";
import { fetchJson } from "../lib/http.js";
import type { ResearchCandidate } from "./types.js";

const HNHitSchema = z.object({
  objectID: z.string(),
  title: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
  points: z.number().nullable().optional(),
  num_comments: z.number().nullable().optional(),
  created_at: z.string(),
  story_text: z.string().nullable().optional(),
});

const HNSearchSchema = z.object({
  hits: z.array(HNHitSchema),
});

const AI_KEYWORDS = [
  "ai",
  "llm",
  "self-host",
  "selfhost",
  "open-source",
  "open source",
  "docker",
  "local",
  "agent",
  "rag",
  "model",
  "gpu",
  "gguf",
  "ollama",
  "mcp",
];

export function parseHackerNewsPayload(
  payload: unknown
): z.infer<typeof HNHitSchema>[] {
  return HNSearchSchema.parse(payload).hits;
}

export async function fetchShowHackerNews(
  minPoints = 50,
  hoursBack = 48,
  maxResults = 8
): Promise<ResearchCandidate[]> {
  const sinceEpoch = Math.floor(Date.now() / 1000 - hoursBack * 3600);
  const url = `https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&numericFilters=created_at_i>${sinceEpoch},points>=${minPoints}&hitsPerPage=30`;

  const payload = await fetchJson<unknown>(url);
  const hits = parseHackerNewsPayload(payload);

  const filtered = hits
    .filter(hit => {
      if (!hit.title || !hit.url) return false;
      const lower = `${hit.title} ${hit.story_text ?? ""}`.toLowerCase();
      return AI_KEYWORDS.some(kw => lower.includes(kw));
    })
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0))
    .slice(0, maxResults);

  return filtered.map(hit => {
    const cleanTitle = (hit.title ?? "").replace(/^Show HN:\s*/i, "").trim();
    const hnDiscussion = `https://news.ycombinator.com/item?id=${hit.objectID}`;
    const canonicalUrl = hit.url ?? hnDiscussion;
    const shortName = cleanTitle.split(/[:\-–—]/)[0]?.trim() || cleanTitle;

    return {
      id: `hn:${hit.objectID}`,
      source: "hackernews",
      name: shortName.slice(0, 40),
      title: cleanTitle,
      canonicalUrl,
      summary: (hit.story_text ?? cleanTitle)
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 260),
      tags: ["open-source", "show-hn", "ai", "self-hosted"],
      publishedAt: hit.created_at,
      popularityScore: hit.points ?? 0,
      metadata: {
        hnPoints: hit.points ?? 0,
        hnComments: hit.num_comments ?? 0,
      },
      sourceText: [
        `Show HN: ${cleanTitle}`,
        `URL: ${canonicalUrl}`,
        `HN Points: ${hit.points ?? 0}, Comments: ${hit.num_comments ?? 0}`,
        hit.story_text
          ? `Author note:\n${hit.story_text.replace(/<[^>]+>/g, " ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
      sourceUrls: Array.from(new Set([canonicalUrl, hnDiscussion])),
    };
  });
}
