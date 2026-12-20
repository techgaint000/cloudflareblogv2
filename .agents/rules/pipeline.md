---
trigger: glob
globs: "scripts/**, .github/workflows/**, config/**"
description: "Rules for GitHub Actions automation, trend ingestion, LLM fallback, humanization, WebP image processing, and Cloudflare Direct Upload."
---

# Pipeline Engineering Rules

## Runtime & Code Style
- Use Node.js 22 LTS (ESM, TypeScript via `tsx`) for all pipeline scripts under `scripts/`.
- Validate every external JSON response and generated frontmatter with `zod`.
- Every HTTP request MUST have a timeout (`AbortSignal.timeout(20000)`) and exponential backoff retry (max 3 attempts on 429/5xx).

## Data Grounding & Deduplication
- Fetch live facts only from GitHub REST API, Hacker News Algolia API, and Hugging Face Hub API.
- Before drafting, load `data/posts-index.json` and reject any candidate repo/URL/title with Jaccard title similarity > 0.65 or identical canonical repo URL.
- Pass raw fetched facts (stars, license, language, README excerpts, release version, HN comments) into the prompt; instruct the LLM to forbid invented benchmarks, fake pricing, or unverified specs.

## Multi-Pass Generation & Anti-Plagiarism
- Use a strict 3-pass chain: (1) Structured JSON outline + fact sheet → (2) Full Markdown draft grounded in sources → (3) Humanization & edit pass.
- Strip stock AI phrasing ("delve", "tapestry", "in today's fast-paced world", "game-changer", "comprehensive guide", "in conclusion") via deterministic regex check + rewrite pass.
- Run a 6-gram sliding-window overlap check against scraped README/source text; reject or rewrite any paragraph with >15% verbatim n-gram overlap.
- Fallback LLM order: Gemini API → Groq API → Cloudflare Workers AI REST API.

## Image & Deploy Rules
- Generate 1200×630 hero image via Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`) with Satori fallback if Workers AI fails.
- Compress all images with `sharp` to WebP (quality 80, max width 1200px, target <120 KB) under `media/YYYY/MM/<slug>.webp`.
- Always run `npm run build` BEFORE deploying to Cloudflare Pages. Abort and fire Discord/Telegram webhook on any failure.
- Deploy `media/` to `CF_IMAGES_PROJECT` and `dist/` to `CF_BLOG_PROJECT` using `wrangler pages deploy` (Direct Upload).
