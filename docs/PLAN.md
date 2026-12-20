# Phased Autonomous Implementation Plan

Execute phases strictly in order. Do not advance until the verification command for the current phase passes with exit code `0` and `docs/MEMORY.md` is updated.

## Phase 0: Workspace Bootstrap & Scaffolding
- [x] Scaffold `satnaing/astro-paper` into project root (preserving `AGENTS.md`, `.agents/`, `docs/`, `config/`, `data/`).
- [x] Configure `astro.config.*` with `output: 'static'`, `SITE_URL`, `@astrojs/sitemap`, and Pagefind post-build step.
- [x] Inspect `src/content.config.ts` and record exact blog directory & schema in `docs/MEMORY.md`.
- [x] Install dev/pipeline dependencies: `zod`, `tsx`, `vitest`, `sharp`, `satori`, `@resvg/resvg-js`, `gray-matter`.
- [x] Verify `config/brand.json`, `config/affiliates.json`, `data/posts-index.json`, and create `.env.example`.
- **Verify:** `npm run typecheck && npm run build` exits `0`.

## Phase 1: Theme Customization, SEO & Trust Pages
- [x] Apply design tokens from `docs/DESIGN.md` (light/dark mode).
- [x] Extend blog collection Zod schema with `postType`, `heroImage`, `heroAlt`, `sourceUrls`, `hasAffiliates`, and optional `rating`.
- [x] Build Astro components: `DisclosureBanner`, `ReviewBox`, `AffiliateCard`, `SourceCitationBox`, `AuthorCard`.
- [x] Inject JSON-LD (`TechArticle` / `Review` + `BreadcrumbList`) and strict canonical URLs into post layout.
- [x] Create static trust pages: `/about`, `/contact`, `/privacy-policy`, `/affiliate-disclosure`, `/editorial-policy`.
- [x] Add `robots.txt` endpoint (`src/pages/robots.txt.ts`), Pagefind search wiring, and optional Cloudflare Web Analytics script tag.
- [x] Seed 1 sample post (`src/content/posts/sample-ollama-review.md`) to verify every component renders cleanly.
- **Verify:** `npm run typecheck && npm run build` produces `dist/sitemap-index.xml`, `dist/rss.xml`, and `dist/pagefind/`.

## Phase 2: Trend Ingestion & Research Modules
- [x] Implement `scripts/sources/github.ts` (trending repos + README + latest release fetcher).
- [x] Implement `scripts/sources/hackernews.ts` (Algolia API `Show HN` fetcher).
- [x] Implement `scripts/sources/huggingface.ts` (trending models + metadata fetcher).
- [x] Implement candidate scorer & deduplicator against `data/posts-index.json`.
- [x] Write Vitest unit tests with mocked API payloads.
- **Verify:** `npm run test` passes all source & deduplication tests.

## Phase 3: Multi-Pass AI Router, Humanizer & Quality Gate
- [x] Implement `scripts/ai/router.ts` (Gemini → Groq → Workers AI fallback with timeouts & retries).
- [x] Implement `scripts/ai/prompts.ts` for all 4 post templates (`review`, `comparison`, `alternatives`, `guide`) using `config/brand.json`.
- [x] Implement 3-pass chain: Outline → Grounded Draft → Humanizer Pass.
- [x] Implement `scripts/ai/quality-gate.ts` (frontmatter Zod validation, word count bounds, banned cliché detector, 6-gram verbatim overlap checker).
- [x] Implement `scripts/publish/internal-links.ts` and `scripts/publish/affiliates.ts`.
- [x] Write Vitest unit tests covering fallback behavior, cliché stripping, and plagiarism rejection.
- **Verify:** `npm run test` passes 100%.

## Phase 4: Copyright-Safe Image Pipeline
- [x] Implement `scripts/media/satori-card.ts` (SVG → PNG fallback cover generator via `@resvg/resvg-js`).
- [x] Implement `scripts/media/generate-hero.ts` (`flux-1-schnell` via Workers AI REST API → Satori/Resvg fallback → `sharp` WebP 1200×630 <120 KB into `media/YYYY/MM/`).
- [x] Add unit/integration test verifying cover card → `sharp` produces a valid `<120 KB` WebP file locally without external keys.
- **Verify:** `npm run test` confirms valid WebP output dimensions & size.

## Phase 5: Pipeline Orchestrator, IndexNow & Alerts
- [x] Implement `scripts/publish/indexnow.ts` and `scripts/publish/notify.ts` (Discord & Telegram auto-detect by URL).
- [x] Implement `scripts/pipeline.ts` supporting `--dry-run`, `--mock` (offline test mode), and `--type=<template>`.
- [x] Update `package.json` scripts (`pipeline:dry`, `pipeline:run`, `pipeline:refresh`, `typecheck`, `test`, `build`).
- **Verify:** `npm run pipeline:dry -- --mock` generates a complete post + WebP + passes quality gate + `npm run build` exits `0`.

## Phase 6: GitHub Actions Workflows & Direct Upload Deploy
- [x] Create `.github/workflows/ci-verify.yml` (runs on push/PR).
- [x] Create `.github/workflows/daily-publish.yml` (cron `0 6 * * *` + `workflow_dispatch`).
- [x] Create `.github/workflows/monthly-refresh.yml` (refreshes GitHub star counts & `modDatetime` on older posts via `scripts/refresh.ts`).
- [x] Kept the accurate seed Ollama review post (indexed in `data/posts-index.json` to prevent duplicate drafting) and wrote concise `README.md` with setup steps for `.pages.dev` free tier & GitHub Secrets.
- **Verify:** YAML syntax validated, final `npm run typecheck && npm run test && npm run build` exits `0`, and completion state logged in `docs/MEMORY.md`.
