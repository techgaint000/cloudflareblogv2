import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

export const BrandConfigSchema = z.object({
  siteName: z.string().min(1),
  tagline: z.string().min(1),
  author: z.object({
    name: z.string().min(1),
    bio: z.string().min(1),
  }),
  tone: z.array(z.string().min(1)).min(1),
  bannedCliches: z.array(z.string().min(1)),
  targetTopics: z.array(z.string().min(1)).min(1),
});

export type BrandConfig = z.infer<typeof BrandConfigSchema>;

export const AffiliateProviderSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  url: z.url(),
  tags: z.array(z.string().min(1)).min(1),
  pitch: z.string().min(1),
});

export const AffiliatesConfigSchema = z.object({
  providers: z.array(AffiliateProviderSchema),
});

export type AffiliateProvider = z.infer<typeof AffiliateProviderSchema>;

export const PostIndexEntrySchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  postType: z.enum(["review", "comparison", "alternatives", "guide"]),
  tags: z.array(z.string().min(1)),
  canonicalSource: z.url(),
  pubDatetime: z.string().min(1),
  summary: z.string().min(1),
});

export type PostIndexEntry = z.infer<typeof PostIndexEntrySchema>;

export const ROOT_DIR = resolve(process.cwd());
export const BLOG_POSTS_DIR = resolve(ROOT_DIR, "src/content/posts");
export const POSTS_INDEX_PATH = resolve(ROOT_DIR, "data/posts-index.json");
export const MEDIA_DIR = resolve(ROOT_DIR, "media");

export function loadBrandConfig(): BrandConfig {
  const raw = readFileSync(resolve(ROOT_DIR, "config/brand.json"), "utf8");
  return BrandConfigSchema.parse(JSON.parse(raw));
}

export function loadAffiliatesConfig(): AffiliateProvider[] {
  const raw = readFileSync(resolve(ROOT_DIR, "config/affiliates.json"), "utf8");
  return AffiliatesConfigSchema.parse(JSON.parse(raw)).providers;
}

export function loadPostsIndex(): PostIndexEntry[] {
  const raw = readFileSync(POSTS_INDEX_PATH, "utf8");
  return z.array(PostIndexEntrySchema).parse(JSON.parse(raw));
}

export function getSiteUrl(): string {
  return (process.env.SITE_URL || "https://openstacklab.pages.dev").replace(
    /\/+$/,
    ""
  );
}

export function getImageCdnUrl(): string {
  return (
    process.env.IMAGE_CDN_URL || "https://openstacklab-images.pages.dev"
  ).replace(/\/+$/, "");
}
