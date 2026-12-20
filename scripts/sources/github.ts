import { z } from "zod";
import { fetchJson, fetchWithRetry } from "../lib/http.js";
import type { ResearchCandidate } from "./types.js";

const GitHubRepoSchema = z.object({
  full_name: z.string(),
  name: z.string(),
  html_url: z.url(),
  description: z.string().nullable().optional(),
  stargazers_count: z.number(),
  forks_count: z.number().default(0),
  language: z.string().nullable().optional(),
  topics: z.array(z.string()).default([]),
  license: z
    .object({ spdx_id: z.string().nullable().optional() })
    .nullable()
    .optional(),
  pushed_at: z.string().optional(),
  updated_at: z.string().optional(),
  created_at: z.string().optional(),
});

const GitHubSearchSchema = z.object({
  items: z.array(GitHubRepoSchema),
});

const GitHubReleaseSchema = z.object({
  tag_name: z.string(),
  name: z.string().nullable().optional(),
  html_url: z.url().optional(),
});

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "OpenStackLab-Pipeline/1.0",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

export async function fetchGitHubReadme(fullName: string): Promise<string> {
  try {
    const res = await fetchWithRetry(
      `https://api.github.com/repos/${fullName}/readme`,
      {
        headers: {
          ...githubHeaders(),
          Accept: "application/vnd.github.raw+json",
        },
        retries: 2,
      }
    );
    if (!res.ok) return "";
    const text = await res.text();
    return text.slice(0, 6000);
  } catch {
    return "";
  }
}

export async function fetchGitHubLatestRelease(
  fullName: string
): Promise<{ tag: string; url?: string } | null> {
  try {
    const res = await fetchWithRetry(
      `https://api.github.com/repos/${fullName}/releases/latest`,
      { headers: githubHeaders(), retries: 2 }
    );
    if (!res.ok) return null;
    const parsed = GitHubReleaseSchema.safeParse(await res.json());
    if (!parsed.success) return null;
    return { tag: parsed.data.tag_name, url: parsed.data.html_url };
  } catch {
    return null;
  }
}

export function parseGitHubSearchPayload(payload: unknown): z.infer<typeof GitHubRepoSchema>[] {
  return GitHubSearchSchema.parse(payload).items;
}

export async function fetchTrendingGitHubRepos(
  topics: string[] = ["self-hosted", "local-llm", "ai-agents", "docker"],
  maxResults = 8
): Promise<ResearchCandidate[]> {
  const sinceDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const topicQuery = topics
    .slice(0, 4)
    .map(t => `topic:${t}`)
    .join(" ");
  const query = encodeURIComponent(
    `${topicQuery} pushed:>=${sinceDate} stars:>=100 archived:false`
  );
  const url = `https://api.github.com/search/repositories?q=${query}&sort=stars&order=desc&per_page=${Math.min(20, maxResults)}`;

  const payload = await fetchJson<unknown>(url, { headers: githubHeaders() });
  const repos = parseGitHubSearchPayload(payload).slice(0, maxResults);

  const candidates: ResearchCandidate[] = [];
  for (const repo of repos) {
    const [readme, release] = await Promise.all([
      fetchGitHubReadme(repo.full_name),
      fetchGitHubLatestRelease(repo.full_name),
    ]);

    const sourceUrls = [repo.html_url];
    if (release?.url) sourceUrls.push(release.url);

    candidates.push({
      id: `gh:${repo.full_name}`,
      source: "github",
      name: repo.name,
      title: `${repo.name}: ${repo.description ?? "Open-source self-hosted project"}`.slice(
        0,
        120
      ),
      canonicalUrl: repo.html_url,
      summary:
        repo.description ??
        `Open-source project ${repo.full_name} with ${repo.stargazers_count} stars.`,
      tags: Array.from(
        new Set(
          [
            ...repo.topics.map(t => t.toLowerCase()),
            "open-source",
            repo.language?.toLowerCase(),
          ].filter((t): t is string => Boolean(t && t.length <= 24))
        )
      ).slice(0, 5),
      publishedAt:
        repo.pushed_at ?? repo.updated_at ?? new Date().toISOString(),
      popularityScore: repo.stargazers_count,
      metadata: {
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        language: repo.language ?? null,
        license: repo.license?.spdx_id ?? null,
        latestRelease: release?.tag ?? null,
      },
      sourceText: [
        `Repository: ${repo.full_name}`,
        `Stars: ${repo.stargazers_count}, Forks: ${repo.forks_count}`,
        `License: ${repo.license?.spdx_id ?? "Unknown"}`,
        `Language: ${repo.language ?? "Unknown"}`,
        release ? `Latest release: ${release.tag}` : "",
        `Description: ${repo.description ?? ""}`,
        readme ? `README excerpt:\n${readme}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      sourceUrls,
    });
  }

  return candidates;
}
