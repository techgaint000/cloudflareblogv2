import { fetchWithRetry } from "../lib/http.js";

export async function pingIndexNow(urls: string[]): Promise<boolean> {
  const key = process.env.INDEXNOW_KEY;
  const siteUrl = process.env.SITE_URL;
  if (!key || !siteUrl || urls.length === 0) {
    console.log("[indexnow] Skipped (INDEXNOW_KEY, SITE_URL, or urls missing).");
    return false;
  }

  const host = new URL(siteUrl).hostname;
  const keyLocation = `${siteUrl.replace(/\/+$/, "")}/${key}.txt`;

  const res = await fetchWithRetry("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host,
      key,
      keyLocation,
      urlList: urls,
    }),
  });

  if (res.ok || res.status === 202) {
    console.log(`[indexnow] Pinged ${urls.length} URL(s) (HTTP ${res.status}).`);
    return true;
  }

  console.warn(`[indexnow] Non-OK response HTTP ${res.status}`);
  return false;
}
