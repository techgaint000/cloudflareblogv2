# Agent Project Memory

> **Agent Instruction:** Read this file at the start of every session. Update "Current Status", "Verified Paths", and "Decision Log" after completing each phase in `docs/PLAN.md`.

## Current Status
- **Active Phase:** Production Live & Automated (Phases 0–6 Complete)
- **Live Blog URL:** `https://openstacklab.pages.dev`
- **Live Image CDN URL:** `https://openstacklab-images.pages.dev`
- **GitHub Repository:** `https://github.com/techgaint000/cloudflareblogv2` (`main`)
- **Latest Verified Pipeline Run:** Run #6 (`50623752442`) — all 13 steps passed in `1m 21s` (commit `0ca1bcb`)
- **Live Posts:** 2 published (`ollama-review-local-llm-8gb-vram`, `synaplan-vs-dify-ai-platform-comparison` with `22.4 KB` WebP hero)
- **Known Blockers:** None (optional: add real affiliate URLs to `config/affiliates.json`, `INDEXNOW_KEY`, `GROQ_API_KEY`, `WEBHOOK_URL`, and Google Search Console verification).

## Verified Workspace Paths
- **Blog Content Directory:** `src/content/posts` (verified via `BLOG_PATH` in `src/content.config.ts`)
- **Static Pages Content Directory:** `src/content/pages`
- **Content Config File:** `src/content.config.ts` (uses `z.coerce.date()` and `z.url()`)
- **Astro Config File:** `astro.config.ts` (`output: "static"`, sitemap excludes `/search/` and adds `<lastmod>` from post frontmatter)
- **AstroPaper Site Config:** `astro-paper.config.ts` (env-driven `SITE_URL`, email `connectme9542@gmail.com`, GitHub social removed)
- **Theme Tokens:** `src/styles/theme.css`
- **Generated Media Output:** `media/YYYY/MM/<slug>.webp`
- **Deduplication Index:** `data/posts-index.json`

## Architecture Decisions
- **2026-12-20:** Static Astro (`satnaing/astro-paper` v7.2.1) + GitHub Actions + 2 Cloudflare Pages Direct Upload projects (`openstacklab`, `openstacklab-images`) under `tempwork7995@gmail.com` — zero Worker traffic, zero R2/D1/KV, no credit card.
- **2026-12-20:** Switched default Gemini primary model to `gemini-3.5-flash-lite` (fast, reliable 2–5s responses without 429/503 spikes), fallback `gemini-3.8-flash` → Groq → Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`). API key passed via `x-goog-api-key` header.
- **2026-12-20:** Guarded `AffiliateCard`, post page disclosure banner, and `matchAffiliatesByTags()` to suppress placeholder `example.com` / `*.example` URLs until real affiliate URLs are configured.
- **2026-12-20:** Replaced floating mobile ToC FAB (`< 80rem`) with inline collapsible `<details>` block above `#article` to eliminate text overlap on narrow screens.

## Session Changelog
- **2026-12-20:** Completed Phases 0–6 scaffold, theme, SEO, trust pages, ingestion, AI router, WebP pipeline, and GitHub Actions workflows.
- **2026-12-20:** Audit fixes: `z.url()` (0 typecheck hints), `x-goog-api-key` header, `cloudflare/wrangler-action@v4`, live browser verification.
- **2026-12-20:** Deployed live to Cloudflare Pages (`openstacklab` + `openstacklab-images`) via GitHub Actions Run #6 (`50623752442`, `1m 21s`, all green). Fixed `secrets.*` in step `if:`, humanizer truncation, `z.coerce.date()`, `git pull --rebase --autostash`, and `stripStockCliches` newline collapse (`[ \t]{2,}`).
- **2026-12-20:** Pre-cron polish: sitemap `<lastmod>` + excluded `/search/`, defaulted Gemini to `gemini-3.5-flash-lite`, removed GitHub social icon, updated email to `connectme9542@gmail.com`, guarded placeholder `example.com` affiliates, replaced mobile floating ToC FAB with inline collapsible ToC.
