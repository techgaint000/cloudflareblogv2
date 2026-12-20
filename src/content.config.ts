import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import config from "@/config";

export const BLOG_PATH = "src/content/posts";

const ratingSchema = z.object({
  score: z.number().min(1).max(5),
  pros: z.array(z.string().min(1)).min(1),
  cons: z.array(z.string().min(1)).min(1),
  requirements: z.string().optional(),
});

const posts = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: `./${BLOG_PATH}` }),
  schema: ({ image }) =>
    z
      .object({
        author: z.string().default(config.site.author),
        pubDatetime: z.coerce.date(),
        modDatetime: z.coerce.date().optional().nullable(),
        title: z.string(),
        featured: z.boolean().optional(),
        draft: z.boolean().optional(),
        tags: z.array(z.string()).default(["open-source"]),
        ogImage: image().or(z.string()).optional(),
        description: z.string(),
        canonicalURL: z.string().optional(),
        hideEditPost: z.boolean().optional(),
        hideToc: z.boolean().optional(),
        timezone: z
          .string()
          .optional()
          .transform(tz => tz || undefined),
        // Editorial blog extensions (docs/ARCHITECTURE.md)
        postType: z
          .enum(["review", "comparison", "alternatives", "guide"])
          .default("guide"),
        heroImage: z.string().optional(),
        heroAlt: z.string().optional(),
        sourceUrls: z.array(z.url()).default([]),
        hasAffiliates: z.boolean().default(false),
        rating: ratingSchema.optional(),
      })
      .refine(data => data.postType !== "review" || data.rating !== undefined, {
        message: "rating is required when postType is 'review'",
        path: ["rating"],
      }),
});

const pages = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: "./src/content/pages" }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    ogImage: z.string().optional(),
    canonicalURL: z.string().optional(),
  }),
});

export const collections = { posts, pages };
