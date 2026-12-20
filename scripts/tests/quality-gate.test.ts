import { describe, expect, it, vi } from "vitest";
import { generateWithFallback } from "../ai/router.js";
import {
  computeMaxSixGramOverlap,
  findBannedCliches,
  runQualityGate,
  stripStockCliches,
} from "../ai/quality-gate.js";
import { injectInternalLinks } from "../publish/internal-links.js";
import { matchAffiliatesByTags } from "../publish/affiliates.js";
import type { AffiliateProvider, PostIndexEntry } from "../lib/config.js";

const validFrontmatter = {
  title: "Open WebUI Review: Self-Hosted Chat UI for Local AI",
  description:
    "Practical technical review of Open WebUI covering Docker deployment, RAG support, GPU sizing, permissions, and honest self-hosting trade-offs.",
  pubDatetime: "2026-12-20T06:00:00Z",
  author: "Editorial Desk",
  slug: "open-webui-review-self-hosted",
  postType: "review" as const,
  featured: false,
  draft: false,
  tags: ["self-hosted", "local-llm", "docker"],
  heroImage: "https://img.example.com/2026/12/open-webui-review-self-hosted.webp",
  heroAlt: "Geometric dark-mode illustration representing Open WebUI",
  sourceUrls: ["https://github.com/open-webui/open-webui"],
  hasAffiliates: true,
  rating: {
    score: 4.5,
    pros: ["Clean Docker deployment", "Built-in RAG support"],
    cons: ["Higher RAM overhead than pure CLI"],
    requirements: "2 vCPU, 4GB RAM minimum",
  },
};

function makeLongBody(extra = ""): string {
  const paragraph =
    "Engineers running private language models benefit from predictable container layouts, strict network isolation, and straightforward upgrade paths. Each deployment stores model references and workspace data inside mounted volumes so backups stay simple and reproducible across staging nodes.";
  return `${Array.from({ length: 28 }, () => paragraph).join("\n\n")}\n\n${extra}`;
}

describe("LLM fallback router", () => {
  it("falls back from Gemini to Groq when Gemini fails", async () => {
    const res = await generateWithFallback(
      { system: "sys", prompt: "hello" },
      {
        gemini: async () => {
          throw new Error("429 quota exceeded");
        },
        groq: async () => "from-groq",
        workersAi: async () => "from-workers",
      }
    );
    expect(res.provider).toBe("groq");
    expect(res.text).toBe("from-groq");
  });

  it("falls back to Workers AI when Gemini and Groq fail", async () => {
    const res = await generateWithFallback(
      { system: "sys", prompt: "hello" },
      {
        gemini: async () => {
          throw new Error("timeout");
        },
        groq: async () => {
          throw new Error("503 unavailable");
        },
        workersAi: async () => "from-workers",
      }
    );
    expect(res.provider).toBe("workers-ai");
    expect(res.text).toBe("from-workers");
  });

  it("uses x-goog-api-key header with gemini-3.5-flash-lite and falls back to gemini-3.8-flash", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevModel = process.env.GEMINI_MODEL;
    const prevFallback = process.env.GEMINI_FALLBACK_MODEL;
    process.env.GEMINI_API_KEY = "test-secret-key";
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODEL;

    const calls: Array<{ url: string; headers: Record<string, string> }> = [];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({ url, headers });
      if (calls.length === 1) {
        return new Response("model error", { status: 404 });
      }
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "fallback-ok" }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    try {
      const res = await generateWithFallback({ system: "sys", prompt: "hi" });
      expect(res.provider).toBe("gemini");
      expect(res.model).toBe("gemini-3.8-flash");
      expect(res.text).toBe("fallback-ok");
      expect(calls).toHaveLength(2);
      expect(calls[0].url).toContain("models/gemini-3.5-flash-lite:generateContent");
      expect(calls[0].url).not.toContain("?key=");
      expect(calls[0].headers["x-goog-api-key"]).toBe("test-secret-key");
      expect(calls[1].url).toContain("models/gemini-3.8-flash:generateContent");
      expect(calls[1].headers["x-goog-api-key"]).toBe("test-secret-key");
    } finally {
      fetchSpy.mockRestore();
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      if (prevModel === undefined) delete process.env.GEMINI_MODEL;
      else process.env.GEMINI_MODEL = prevModel;
      if (prevFallback === undefined) delete process.env.GEMINI_FALLBACK_MODEL;
      else process.env.GEMINI_FALLBACK_MODEL = prevFallback;
    }
  });
});

describe("quality gate & humanizer", () => {
  const banned = ["delve", "game-changer", "in conclusion", "comprehensive guide"];

  it("strips stock AI clichés deterministically without collapsing Markdown newlines", () => {
    const dirty =
      "## Summary\n\nIn today's fast-paced world, let's delve into this game-changer.\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\nIn conclusion, it helps.";
    const clean = stripStockCliches(dirty);
    expect(findBannedCliches(clean, banned)).toHaveLength(0);
    expect(clean).toContain("## Summary\n\n");
    expect(clean).toContain("| A | B |\n| --- | --- |\n| 1 | 2 |");
  });

  it("passes valid review posts", () => {
    const result = runQualityGate({
      frontmatter: validFrontmatter,
      markdownBody: makeLongBody(),
      sourceText: "Unrelated upstream readme about container networking flags.",
      bannedCliches: banned,
      existingSlugs: ["ollama-review"],
      heroExists: true,
    });
    expect(result.passed).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects excessive 6-gram verbatim overlap", () => {
    const copied =
      "Open WebUI is an extensible feature-rich and user-friendly self-hosted AI platform designed to operate entirely offline inside local networks with support for Ollama and OpenAI APIs.";
    const overlap = computeMaxSixGramOverlap(copied, copied, 6);
    expect(overlap).toBe(1);

    const gate = runQualityGate({
      frontmatter: validFrontmatter,
      markdownBody: makeLongBody(copied),
      sourceText: copied,
      bannedCliches: banned,
      existingSlugs: [],
    });
    expect(gate.passed).toBe(false);
    expect(gate.errors.some(e => e.includes("6-gram"))).toBe(true);
  });

  it("rejects broken internal links and missing rating on review posts", () => {
    const gate = runQualityGate({
      frontmatter: { ...validFrontmatter, rating: undefined },
      markdownBody: makeLongBody("Read [more](/posts/does-not-exist/) today."),
      sourceText: "Unrelated source.",
      bannedCliches: banned,
      existingSlugs: ["ollama-review"],
    });
    expect(gate.passed).toBe(false);
    expect(gate.errors.some(e => e.includes("rating"))).toBe(true);
    expect(gate.errors.some(e => e.includes("does-not-exist"))).toBe(true);
  });
});

describe("internal links & affiliates", () => {
  const index: PostIndexEntry[] = [
    {
      slug: "ollama-review",
      title: "Ollama Review",
      postType: "review",
      tags: ["local-llm", "docker"],
      canonicalSource: "https://github.com/ollama/ollama",
      pubDatetime: "2026-12-19T00:00:00Z",
      summary: "Ollama summary",
    },
  ];

  const affiliates: AffiliateProvider[] = [
    {
      id: "hostinger",
      name: "Hostinger KVM",
      url: "https://hostinger.com/ref-live",
      tags: ["self-hosted", "docker"],
      pitch: "VPS hosting",
    },
    {
      id: "placeholder",
      name: "Placeholder Host",
      url: "https://example.com/ref/placeholder",
      tags: ["self-hosted", "docker"],
      pitch: "Should never match",
    },
    {
      id: "n8n",
      name: "n8n Cloud",
      url: "https://n8n.io/ref-live",
      tags: ["automation"],
      pitch: "Workflows",
    },
  ];

  it("injects related reading links by tag overlap", () => {
    const out = injectInternalLinks(
      "Body text.",
      "new-post",
      ["docker"],
      index
    );
    expect(out.injectedSlugs).toEqual(["ollama-review"]);
    expect(out.markdown).toContain("/posts/ollama-review/");
  });

  it("matches affiliate providers strictly by tags and excludes example.com placeholders", () => {
    const matched = matchAffiliatesByTags(["docker", "self-hosted"], affiliates);
    expect(matched.map(p => p.id)).toEqual(["hostinger"]);
  });
});
