# AGENTS.md — Autonomous Static AI Tech Blog

## Project Identity
- **Niche:** Open-Source, Self-Hosted & Local AI Software (reviews, comparisons, self-hosting guides, trending releases).
- **Architecture:** 100% static Astro site (`satnaing/astro-paper` base) + GitHub Actions daily pipeline + 2 Cloudflare Pages projects via Direct Upload.
- **Zero-Cost Invariant:** Must run on Free tiers with NO credit card. Strictly NO Cloudflare R2, D1, KV, Pages Functions, or SSR.

## Authoritative Docs (Read Before Coding)
- Requirements & features: `docs/PRD.md`
- System design & schemas: `docs/ARCHITECTURE.md`
- UI/UX & SEO layout: `docs/DESIGN.md`
- Step-by-step build order: `docs/PLAN.md`
- Living session state: `docs/MEMORY.md`

## Hard Constraints
- **Static only:** `astro.config.*` MUST output static HTML (`output: 'static'`). Zero server adapters.
- **Zero Git builds on Cloudflare:** Deploy both `blog-site` and `blog-images` solely via `wrangler pages deploy` from GitHub Actions.
- **Image compliance:** Only use `@cf/black-forest-labs/flux-1-schnell` (Apache 2.0) or Satori-rendered PNG→WebP cards. Never use `flux-1-dev`. Never scrape external copyrighted images.
- **Model IDs:** Keep all LLM model names configurable via env vars with safe defaults; never hardcode paid-only models.
- **Security:** Never hardcode API tokens or secrets. Read all credentials from `process.env`. Validate all external API inputs with `zod`.
- **Content directory check:** After scaffolding `satnaing/astro-paper`, inspect `src/content.config.ts` to confirm exact blog post directory (`src/data/blog` vs `src/content/blog`) and record it in `docs/MEMORY.md`.

## Mandatory Autonomous Loop
1. Read `docs/MEMORY.md` and `docs/PLAN.md` to identify the next unchecked phase.
2. Inspect target files before editing.
3. Implement only the current phase cleanly (TypeScript strict mode, ESM).
4. Run the phase verification commands (`npm run typecheck`, `npm run test`, `npm run build`).
5. Fix all errors until every check exits `0`.
6. Update `docs/MEMORY.md` (completed items, decisions, verified paths) and check off completed boxes in `docs/PLAN.md` before starting the next phase.

## Standard Commands
- `npm run dev` — Local Astro preview
- `npm run build` — Production static build + Pagefind indexing
- `npm run typecheck` — `astro check && tsc --noEmit`
- `npm run test` — Run pipeline unit & schema validation tests (`vitest`)
- `npm run pipeline:dry` — Run full content generation in dry-run mode (no deploy, no commit)
