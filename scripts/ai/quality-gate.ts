import { z } from "zod";

export const FrontmatterSchema = z
  .object({
    title: z.string().min(45).max(65),
    description: z.string().min(120).max(160),
    pubDatetime: z.string().refine(val => !Number.isNaN(Date.parse(val)), {
      message: "pubDatetime must be a valid ISO8601 date",
    }),
    modDatetime: z
      .string()
      .refine(val => !Number.isNaN(Date.parse(val)), {
        message: "modDatetime must be a valid ISO8601 date",
      })
      .optional(),
    author: z.string().min(1),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug must be kebab-case"),
    postType: z.enum(["review", "comparison", "alternatives", "guide"]),
    featured: z.boolean(),
    draft: z.boolean(),
    tags: z.array(z.string().regex(/^[a-z0-9-]+$/)).min(3).max(5),
    heroImage: z.url(),
    heroAlt: z.string().min(5),
    sourceUrls: z.array(z.url()).min(1),
    hasAffiliates: z.boolean(),
    rating: z
      .object({
        score: z.number().min(1).max(5),
        pros: z.array(z.string().min(3)).min(2),
        cons: z.array(z.string().min(3)).min(1),
        requirements: z.string().optional(),
      })
      .optional(),
  })
  .refine(data => data.postType !== "review" || data.rating !== undefined, {
    message: "rating is required when postType === 'review'",
    path: ["rating"],
  });

export type PostFrontmatter = z.infer<typeof FrontmatterSchema>;

export interface QualityGateInput {
  frontmatter: unknown;
  markdownBody: string;
  sourceText: string;
  bannedCliches: string[];
  existingSlugs: string[];
  heroExists?: boolean;
  minWords?: number;
  maxWords?: number;
  maxCliches?: number;
  maxNgramOverlap?: number;
}

export interface QualityGateResult {
  passed: boolean;
  errors: string[];
  metrics: {
    wordCount: number;
    clicheCount: number;
    clichesFound: string[];
    maxNgramOverlap: number;
    brokenInternalLinks: string[];
  };
}

export function countWords(markdown: string): number {
  const cleaned = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_~|]/g, " ")
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findBannedCliches(
  text: string,
  bannedCliches: string[]
): string[] {
  const found: string[] = [];
  for (const phrase of bannedCliches) {
    const regex = new RegExp(`\\b${escapeRegex(phrase)}\\b`, "gi");
    const matches = text.match(regex);
    if (matches) {
      for (const m of matches) found.push(m.toLowerCase());
    }
  }
  return found;
}

export function stripStockCliches(text: string): string {
  return text
    .replace(/\bin today's fast-paced world,?\s*/gi, "")
    .replace(/\bit is worth noting that\s*/gi, "")
    .replace(/\bin conclusion,?\s*/gi, "Bottom line: ")
    .replace(/\bdelve into\b/gi, "examine")
    .replace(/\bgame-changer\b/gi, "significant shift")
    .replace(/\bcomprehensive guide\b/gi, "practical walkthrough")
    .replace(/\bseamless integration\b/gi, "straightforward setup")
    .replace(/\belevate your workflow\b/gi, "speed up your workflow")
    .replace(/\bunlock the power of\b/gi, "use")
    .replace(/\bever-evolving landscape\b/gi, "changing ecosystem")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function buildNgrams(words: string[], n: number): Set<string> {
  const set = new Set<string>();
  if (words.length < n) return set;
  for (let i = 0; i <= words.length - n; i++) {
    set.add(words.slice(i, i + n).join(" "));
  }
  return set;
}

/**
 * Computes maximum verbatim 6-gram overlap ratio across prose paragraphs
 * (excluding fenced code blocks) against sourceText.
 */
export function computeMaxSixGramOverlap(
  markdownBody: string,
  sourceText: string,
  n = 6
): number {
  const sourceNgrams = buildNgrams(tokenizeWords(sourceText), n);
  if (sourceNgrams.size === 0) return 0;

  const withoutCode = markdownBody.replace(/```[\s\S]*?```/g, "");
  const paragraphs = withoutCode
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(p => !p.startsWith("#") && !p.startsWith("|"));

  let maxOverlap = 0;
  for (const para of paragraphs) {
    const words = tokenizeWords(para);
    if (words.length < n) continue;
    const total = words.length - n + 1;
    let hits = 0;
    for (let i = 0; i < total; i++) {
      if (sourceNgrams.has(words.slice(i, i + n).join(" "))) {
        hits++;
      }
    }
    const ratio = hits / total;
    if (ratio > maxOverlap) maxOverlap = ratio;
  }
  return Number(maxOverlap.toFixed(4));
}

export function findBrokenInternalLinks(
  markdownBody: string,
  existingSlugs: string[]
): string[] {
  const slugSet = new Set(existingSlugs.map(s => s.replace(/^\/|\/$/g, "")));
  const broken: string[] = [];
  const regex = /\]\(\/posts\/([a-z0-9-]+)\/?\)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdownBody)) !== null) {
    const slug = match[1];
    if (!slugSet.has(slug)) {
      broken.push(`/posts/${slug}/`);
    }
  }
  return Array.from(new Set(broken));
}

export function runQualityGate(input: QualityGateInput): QualityGateResult {
  const {
    frontmatter,
    markdownBody,
    sourceText,
    bannedCliches,
    existingSlugs,
    heroExists = true,
    minWords = 900,
    maxWords = 2500,
    maxCliches = 2,
    maxNgramOverlap: overlapLimit = 0.15,
  } = input;

  const errors: string[] = [];

  const parsedFm = FrontmatterSchema.safeParse(frontmatter);
  if (!parsedFm.success) {
    for (const issue of parsedFm.error.issues) {
      errors.push(`Frontmatter ${issue.path.join(".")}: ${issue.message}`);
    }
  }

  const wordCount = countWords(markdownBody);
  if (wordCount < minWords || wordCount > maxWords) {
    errors.push(
      `Word count ${wordCount} outside allowed range [${minWords}, ${maxWords}]`
    );
  }

  const clichesFound = findBannedCliches(markdownBody, bannedCliches);
  if (clichesFound.length > maxCliches) {
    errors.push(
      `Banned clichés exceeded (${clichesFound.length} > ${maxCliches}): ${Array.from(
        new Set(clichesFound)
      ).join(", ")}`
    );
  }

  const maxNgramOverlap = computeMaxSixGramOverlap(markdownBody, sourceText, 6);
  if (maxNgramOverlap > overlapLimit) {
    errors.push(
      `6-gram verbatim overlap ${(maxNgramOverlap * 100).toFixed(1)}% exceeds ${(
        overlapLimit * 100
      ).toFixed(0)}%`
    );
  }

  const brokenInternalLinks = findBrokenInternalLinks(
    markdownBody,
    existingSlugs
  );
  if (brokenInternalLinks.length > 0) {
    errors.push(`Broken internal links: ${brokenInternalLinks.join(", ")}`);
  }

  if (!heroExists) {
    errors.push("Missing generated hero WebP image file");
  }

  return {
    passed: errors.length === 0,
    errors,
    metrics: {
      wordCount,
      clicheCount: clichesFound.length,
      clichesFound,
      maxNgramOverlap,
      brokenInternalLinks,
    },
  };
}
