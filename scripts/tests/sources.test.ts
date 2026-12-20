import { describe, expect, it } from "vitest";
import { parseGitHubSearchPayload } from "../sources/github.js";
import { parseHackerNewsPayload } from "../sources/hackernews.js";
import { parseHuggingFacePayload } from "../sources/huggingface.js";
import {
  filterAndScoreCandidates,
  isDuplicateCandidate,
  jaccardSimilarity,
  normalizeCanonicalUrl,
} from "../lib/dedup.js";
import type { ResearchCandidate } from "../sources/types.js";
import type { AffiliateProvider, PostIndexEntry } from "../lib/config.js";

const mockAffiliates: AffiliateProvider[] = [
  {
    id: "hostinger-vps",
    name: "Hostinger KVM VPS",
    url: "https://example.com/ref/hostinger",
    tags: ["self-hosted", "docker", "vps"],
    pitch: "Budget KVM VPS.",
  },
];

const mockIndex: PostIndexEntry[] = [
  {
    slug: "ollama-review-2026",
    title: "Ollama Review: Local LLM Runner on 8GB VRAM",
    postType: "review",
    tags: ["local-llm", "ollama"],
    canonicalSource: "https://github.com/ollama/ollama",
    pubDatetime: "2026-12-18T06:00:00Z",
    summary: "Ollama review.",
  },
];

describe("source payload validation", () => {
  it("parses valid GitHub search JSON", () => {
    const items = parseGitHubSearchPayload({
      items: [
        {
          full_name: "open-webui/open-webui",
          name: "open-webui",
          html_url: "https://github.com/open-webui/open-webui",
          description: "User-friendly AI interface",
          stargazers_count: 50000,
          forks_count: 6000,
          language: "Python",
          topics: ["self-hosted", "docker"],
          license: { spdx_id: "MIT" },
        },
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0].full_name).toBe("open-webui/open-webui");
  });

  it("rejects malformed GitHub search JSON", () => {
    expect(() => parseGitHubSearchPayload({ wrong: true })).toThrow();
  });

  it("parses Hacker News Algolia payload", () => {
    const hits = parseHackerNewsPayload({
      hits: [
        {
          objectID: "12345",
          title: "Show HN: LocalRAG",
          url: "https://example.com/localrag",
          points: 120,
          num_comments: 30,
          created_at: "2026-12-19T12:00:00Z",
        },
      ],
    });
    expect(hits[0].objectID).toBe("12345");
  });

  it("parses Hugging Face models payload", () => {
    const models = parseHuggingFacePayload([
      {
        id: "Qwen/Qwen2.5-7B-Instruct",
        likes: 1500,
        downloads: 200000,
        pipeline_tag: "text-generation",
        tags: ["license:apache-2.0", "transformers"],
      },
    ]);
    expect(models[0].id).toBe("Qwen/Qwen2.5-7B-Instruct");
  });
});

describe("deduplication and scoring", () => {
  it("normalizes canonical URLs consistently", () => {
    expect(normalizeCanonicalUrl("https://www.GitHub.com/ollama/ollama/")).toBe(
      "https://github.com/ollama/ollama"
    );
  });

  it("detects high Jaccard title similarity", () => {
    const sim = jaccardSimilarity(
      "Ollama Review: Local LLM Runner on 8GB VRAM",
      "Ollama Review: Local LLM Runner for 8GB VRAM"
    );
    expect(sim).toBeGreaterThan(0.65);
  });

  it("rejects duplicate canonical source URLs and similar titles", () => {
    const base: ResearchCandidate = {
      id: "gh:ollama/ollama",
      source: "github",
      name: "Ollama",
      title: "Completely Different Title",
      canonicalUrl: "https://github.com/ollama/ollama/",
      summary: "Local LLM runner",
      tags: ["local-llm"],
      publishedAt: new Date().toISOString(),
      popularityScore: 100000,
      metadata: {},
      sourceText: "Ollama",
      sourceUrls: ["https://github.com/ollama/ollama"],
    };
    expect(isDuplicateCandidate(base, mockIndex)).toBe(true);
  });

  it("scores fresh self-hosted candidates higher", () => {
    const now = Date.parse("2026-12-20T06:00:00Z");
    const fresh: ResearchCandidate = {
      id: "gh:fresh/app",
      source: "github",
      name: "FreshApp",
      title: "FreshApp Self-Hosted Docker Tool",
      canonicalUrl: "https://github.com/fresh/app",
      summary: "Self-hosted docker workflow tool",
      tags: ["self-hosted", "docker"],
      publishedAt: "2026-12-20T01:00:00Z",
      popularityScore: 5000,
      metadata: {},
      sourceText: "FreshApp",
      sourceUrls: ["https://github.com/fresh/app"],
    };
    const old: ResearchCandidate = {
      ...fresh,
      id: "gh:old/app",
      title: "OldTool Random Utility",
      canonicalUrl: "https://github.com/old/app",
      tags: ["misc"],
      summary: "Misc library",
      publishedAt: "2026-08-01T00:00:00Z",
      popularityScore: 150,
    };

    const ranked = filterAndScoreCandidates(
      [old, fresh],
      mockIndex,
      mockAffiliates,
      now
    );
    expect(ranked[0].id).toBe("gh:fresh/app");
    expect(ranked[0].totalScore).toBeGreaterThan(ranked[1].totalScore);
  });
});
