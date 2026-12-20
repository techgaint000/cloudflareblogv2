import { fetchTrendingGitHubRepos } from "./github.js";
import { fetchShowHackerNews } from "./hackernews.js";
import { fetchTrendingHuggingFaceModels } from "./huggingface.js";
import type { ResearchCandidate } from "./types.js";

export async function gatherAllCandidates(): Promise<ResearchCandidate[]> {
  const results = await Promise.allSettled([
    fetchTrendingGitHubRepos(),
    fetchShowHackerNews(),
    fetchTrendingHuggingFaceModels(),
  ]);

  const candidates: ResearchCandidate[] = [];
  const names = ["GitHub", "Hacker News", "Hugging Face"];

  results.forEach((result, i) => {
    if (result.status === "fulfilled") {
      candidates.push(...result.value);
    } else {
      console.warn(
        `[sources] ${names[i]} fetch failed:`,
        result.reason instanceof Error ? result.reason.message : result.reason
      );
    }
  });

  return candidates;
}

export function createMockCandidate(): ResearchCandidate {
  return {
    id: "gh:open-webui/open-webui",
    source: "github",
    name: "Open WebUI",
    title: "Open WebUI: Self-Hosted Interface for Local LLMs and RAG",
    canonicalUrl: "https://github.com/open-webui/open-webui",
    summary:
      "Extensible, feature-rich self-hosted AI interface supporting Ollama and OpenAI-compatible APIs.",
    tags: ["self-hosted", "local-llm", "docker", "open-source"],
    publishedAt: new Date().toISOString(),
    popularityScore: 68500,
    metadata: {
      stars: 68500,
      forks: 8400,
      language: "Python",
      license: "MIT",
      latestRelease: "v0.5.20",
    },
    sourceText: [
      "Repository: open-webui/open-webui",
      "Stars: 68500, Forks: 8400",
      "License: MIT",
      "Language: Python",
      "Latest release: v0.5.20",
      "Open WebUI is an extensible, self-hosted web interface for local and API-backed language models with built-in RAG document indexing, Docker deployment, and role-based access control.",
    ].join("\n"),
    sourceUrls: [
      "https://github.com/open-webui/open-webui",
      "https://github.com/open-webui/open-webui/releases/tag/v0.5.20",
    ],
  };
}
