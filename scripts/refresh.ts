import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import matter from "gray-matter";
import { BLOG_POSTS_DIR, loadPostsIndex } from "./lib/config.js";
import { fetchJson } from "./lib/http.js";

const STALE_DAYS = 180;

function extractGitHubRepo(url: string): string | null {
  const match = /^https?:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/i.exec(
    url
  );
  return match ? `${match[1]}/${match[2]}` : null;
}

async function runRefresh(): Promise<void> {
  const index = loadPostsIndex();
  const cutoffMs = Date.now() - STALE_DAYS * 24 * 60 * 60 * 1000;
  const stale = index.filter(entry => Date.parse(entry.pubDatetime) < cutoffMs);

  if (stale.length === 0) {
    console.log(`[refresh] No posts older than ${STALE_DAYS} days.`);
    return;
  }

  let updated = 0;
  for (const entry of stale) {
    const repo = extractGitHubRepo(entry.canonicalSource);
    const filePath = resolve(BLOG_POSTS_DIR, `${entry.slug}.md`);
    if (!repo || !existsSync(filePath)) continue;

    try {
      const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "User-Agent": "OpenStackLab-Refresh/1.0",
      };
      if (process.env.GITHUB_TOKEN) {
        headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
      }

      const data = await fetchJson<{ stargazers_count?: number }>(
        `https://api.github.com/repos/${repo}`,
        { headers }
      );
      if (typeof data.stargazers_count !== "number") continue;

      const parsed = matter(readFileSync(filePath, "utf8"));
      parsed.data.modDatetime = new Date().toISOString();
      writeFileSync(
        filePath,
        matter.stringify(parsed.content, parsed.data),
        "utf8"
      );
      updated++;
      console.log(
        `[refresh] Updated modDatetime for ${entry.slug} (${repo}: ${data.stargazers_count} stars)`
      );
    } catch (err) {
      console.warn(
        `[refresh] Failed refreshing ${entry.slug}:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  console.log(`[refresh] Completed. Updated ${updated}/${stale.length} stale post(s).`);
}

runRefresh().catch(err => {
  console.error("[refresh] FATAL:", err);
  process.exit(1);
});
