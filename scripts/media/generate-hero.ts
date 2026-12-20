import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import sharp from "sharp";
import { fetchWithRetry } from "../lib/http.js";
import { getImageCdnUrl, getSiteUrl, MEDIA_DIR } from "../lib/config.js";
import { renderCoverCardPng } from "./satori-card.js";
import type { PostTemplateType } from "../sources/types.js";

const TARGET_MAX_BYTES = 120 * 1024;
const ALLOWED_IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";

export interface GenerateHeroOptions {
  slug: string;
  title: string;
  postType: PostTemplateType;
  siteName: string;
  pubDate?: Date;
  mock?: boolean;
  outputRoot?: string;
}

export interface GeneratedHero {
  filePath: string;
  relativePath: string; // e.g. "2026/12/slug.webp"
  publicUrl: string;
  bytes: number;
  width: number;
  height: number;
  generator: "flux-1-schnell" | "satori-card";
}

function buildFluxPrompt(title: string, postType: PostTemplateType): string {
  return [
    "Minimalist dark-mode isometric 3D geometric tech illustration representing",
    `${postType} software engineering concept inspired by "${title}".`,
    "Deep teal (#0F766E, #2DD4BF) and dark slate (#0D1117, #161B22) palette,",
    "clean architectural lighting, abstract server nodes and glass layers,",
    "editorial magazine cover aesthetic,",
    "strictly no text, no letters, no words, no numbers, no logos, no watermarks, no human hands.",
  ].join(" ");
}

async function generateWithFlux(prompt: string): Promise<Buffer> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    throw new Error("Cloudflare Workers AI credentials missing");
  }

  const configuredModel =
    process.env.WORKERS_AI_IMAGE_MODEL || ALLOWED_IMAGE_MODEL;
  if (configuredModel !== ALLOWED_IMAGE_MODEL) {
    throw new Error(
      `Disallowed image model "${configuredModel}". Only ${ALLOWED_IMAGE_MODEL} (Apache 2.0) is permitted.`
    );
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${ALLOWED_IMAGE_MODEL}`;
  const res = await fetchWithRetry(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt, steps: 4 }),
    timeoutMs: 30_000,
    retries: 2,
  });

  if (!res.ok) {
    throw new Error(`Workers AI image generation HTTP ${res.status}`);
  }

  const json = (await res.json()) as { result?: { image?: string } };
  if (!json.result?.image) {
    throw new Error("Workers AI did not return result.image base64 payload");
  }
  return Buffer.from(json.result.image, "base64");
}

async function compressToWebpUnderLimit(
  inputBuffer: Buffer,
  outPath: string
): Promise<{ bytes: number; width: number; height: number }> {
  mkdirSync(dirname(outPath), { recursive: true });

  const qualities = [80, 72, 62, 50, 40];
  let webpBuffer: Buffer | null = null;

  for (const quality of qualities) {
    const candidate = await sharp(inputBuffer)
      .resize(1200, 630, { fit: "cover", position: "center" })
      .webp({ quality, effort: 5 })
      .toBuffer();
    webpBuffer = candidate;
    if (candidate.byteLength < TARGET_MAX_BYTES) break;
  }

  if (!webpBuffer) {
    throw new Error("Failed to encode WebP buffer");
  }

  writeFileSync(outPath, webpBuffer);
  const meta = await sharp(webpBuffer).metadata();
  return {
    bytes: statSync(outPath).size,
    width: meta.width ?? 1200,
    height: meta.height ?? 630,
  };
}

export async function generateHeroImage(
  options: GenerateHeroOptions
): Promise<GeneratedHero> {
  const pubDate = options.pubDate ?? new Date();
  const year = String(pubDate.getUTCFullYear());
  const month = String(pubDate.getUTCMonth() + 1).padStart(2, "0");
  const relativePath = `${year}/${month}/${options.slug}.webp`;
  const filePath = resolve(options.outputRoot ?? MEDIA_DIR, relativePath);

  let rawImage: Buffer;
  let generator: "flux-1-schnell" | "satori-card";

  if (options.mock) {
    rawImage = renderCoverCardPng({
      title: options.title,
      postType: options.postType,
      siteName: options.siteName,
      domain: getSiteUrl(),
    });
    generator = "satori-card";
  } else {
    try {
      rawImage = await generateWithFlux(
        buildFluxPrompt(options.title, options.postType)
      );
      generator = "flux-1-schnell";
    } catch (err) {
      console.warn(
        "[media] FLUX generation unavailable, using branded cover card fallback:",
        err instanceof Error ? err.message : err
      );
      rawImage = renderCoverCardPng({
        title: options.title,
        postType: options.postType,
        siteName: options.siteName,
        domain: getSiteUrl(),
      });
      generator = "satori-card";
    }
  }

  const { bytes, width, height } = await compressToWebpUnderLimit(
    rawImage,
    filePath
  );

  return {
    filePath,
    relativePath,
    publicUrl: `${getImageCdnUrl()}/${relativePath}`,
    bytes,
    width,
    height,
    generator,
  };
}
