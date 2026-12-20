# Agent Project Memory

> **Agent Instruction:** Read this file at the start of every session. Update "Current Status", "Verified Paths", and "Decision Log" after completing each phase in `docs/PLAN.md`.

## Current Status
- **Active Phase:** Complete (Phases 0–6 Finished)
- **Completed Phases:** Phase 0, Phase 1, Phase 2, Phase 3, Phase 4, Phase 5, Phase 6
- **Known Blockers:** None (live daily publishing requires configuring GitHub Secrets listed in `README.md`)

## Verified Workspace Paths
- **Blog Content Directory:** `src/content/posts` (verified via `BLOG_PATH` in `src/content.config.ts`)
- **Static Pages Content Directory:** `src/content/pages`
- **Content Config File:** `src/content.config.ts`
- **Astro Config File:** `astro.config.ts` (with `output: "static"`)
- **AstroPaper Site Config:** `astro-paper.config.ts` (env-driven `SITE_URL`)
- **Theme Tokens:** `src/styles/theme.css`
- **Generated Media Output:** `media/YYYY/MM/<slug>.webp`
- **Deduplication Index:** `data/posts-index.json`

## Architecture Decisions
- **2026-12-20:** Chose static Astro (`satnaing/astro-paper` v7.2.1) + GitHub Actions + 2 Cloudflare Pages projects via Direct Upload to keep Cloudflare Worker usage at 0/day and avoid credit-card services (R2).
- **2026-12-20:** Kept `SITE_URL` and `IMAGE_CDN_URL` 100% env-driven so the site deploys immediately on free `*.pages.dev` subdomains and upgrades to a custom domain with zero code changes.
- **2026-12-20:** Locked niche to Open-Source, Self-Hosted & Local AI Software using GitHub, HN Algolia, and Hugging Face free APIs.
- **2026-12-20:** Locked image generation to `@cf/black-forest-labs/flux-1-schnell` (Apache 2.0) with local SVG → `@resvg/resvg-js` → `sharp` WebP fallback (verified 17.6 KB 1200×630 WebP output).
- **2026-12-20:** Kept one accurate seed post (`src/content/posts/sample-ollama-review.md`) indexed in `data/posts-index.json` so initial deploys have working Pagefind search, RSS, sitemap, ReviewBox, DisclosureBanner, AffiliateCard, SourceCitationBox, and AuthorCard without duplicate drafting.

## Session Changelog
- **2026-12-20:** Phase 0–1 complete: scaffolded AstroPaper v7, installed `zod`, `gray-matter`, `tsx`, `vitest`, `@resvg/resvg-js`, configured `output: "static"`, Inter/JetBrains Mono design tokens, extended Zod schema, built 6 editorial components, JSON-LD (`TechArticle`/`Review` + `BreadcrumbList`), 5 trust pages, and seed Ollama review. `typecheck` + `build` passed with 0 errors.
- **2026-12-20:** Phase 2–4 complete: implemented GitHub/HN/HF source ingestion with Zod validation and Jaccard/URL deduplication, Gemini→Groq→Workers AI fallback router, 3-pass prompt builders, cliché/6-gram quality gate, internal-link and affiliate helpers, and FLUX/Resvg→sharp WebP hero generator. `npm run test` passed 17/17.
- **2026-12-20:** Phase 5–6 complete: built `scripts/pipeline.ts` (`--dry-run`, `--mock`, `--type=`), `scripts/publish/indexnow.ts`, `scripts/publish/notify.ts`, `scripts/refresh.ts`, `.github/workflows/{ci-verify,daily-publish,monthly-refresh}.yml`, and `README.md`. `pipeline:dry -- --mock` succeeded (1195 words, 0 clichés, 0.0% 6-gram overlap, 17.6 KB WebP) and all 3 workflow YAML files validated cleanly.
