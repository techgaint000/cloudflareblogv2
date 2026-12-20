# Product Requirements Document (PRD)

## 1. Objective
Build a fully automated, $0/month static tech blog covering **Open-Source, Self-Hosted & Local AI Software** that publishes 1 fact-grounded, humanized, SEO-optimized post per day on Cloudflare Pages with zero Worker traffic consumption and no credit card required.

## 2. Target Audience
- Developers, homelab enthusiasts, indie hackers, and privacy-focused builders looking for open-source alternatives, self-hosting tutorials, and local LLM guides (4GB–24GB VRAM).

## 3. Core Functional Requirements

### F1. Trend Discovery Engine
- Pull daily candidates from:
  1. GitHub Search/Trending API (new & fast-growing repos in topics: `self-hosted`, `local-llm`, `open-source`, `ai-agents`, `docker`).
  2. Hacker News Algolia API (`Show HN` posts from last 48h with >= 50 points).
  3. Hugging Face Hub API (trending open-weights models with parameter count & license).
- Score candidates by freshness, community velocity, commercial/affiliate fit, and non-duplication against `data/posts-index.json`.

### F2. Source-Grounded Research & Content Generation
- Support 4 repeatable post templates (rotated automatically):
  - `review`: Deep-dive tool/repo review (pros, cons, hardware/VPS requirements, setup overview, verdict).
  - `comparison`: `[Tool A] vs [Tool B]` head-to-head with structured Markdown comparison table.
  - `alternatives`: `Best Open-Source Alternatives to [Paid SaaS]` with quick-pick matrix.
  - `guide`: `How to Self-Host [Trending Tool]` with Docker Compose snippet and resource sizing.
- Word count target: 1,100–1,800 words, scannable H2/H3 structure, concrete metrics, zero fabricated specs.
- Multi-pass humanizer + 6-gram plagiarism gate against fetched source text.
- Automated internal linking: inject 2–4 natural links to existing posts from `data/posts-index.json`.
- Contextual affiliate injection: match post tags against `config/affiliates.json` and append clean recommendation callouts (Hostinger, DigitalOcean, Vultr, n8n, Make).

### F3. Copyright-Safe Image Pipeline
- Generate a clean editorial tech-style hero visual via Workers AI `flux-1-schnell` (no text/logos inside generated art) or fallback to Satori SVG→PNG branded cover card.
- Convert and resize to WebP (`1200x630`, `<120 KB`) and host on separate Cloudflare Pages project (`https://img.<domain>/YYYY/MM/<slug>.webp`).

### F4. Pre-Publish Quality Gate
- Reject & alert if any check fails:
  - Zod frontmatter schema validation fails.
  - Word count < 900 or > 2,500.
  - Banned AI cliché count > 2 after humanization pass.
  - Verbatim 6-gram overlap > 15%.
  - Missing hero image or broken internal link slugs.
  - `npm run build` exits non-zero.

### F5. Distribution, Indexing & Monitoring
- Deploy images (`media/`) and site (`dist/`) via Wrangler Direct Upload.
- Ping IndexNow API with the newly published URL.
- Send structured summary (title, URL, LLM provider used, word count, image KB, build time) or error stack trace to Discord/Telegram webhook.
- Monthly maintenance workflow: flag posts older than 180 days for automated spec/star-count refresh.

### F6. Trust, Legal & AdSense Readiness
- Static pages: `/about`, `/contact`, `/privacy-policy`, `/affiliate-disclosure`, `/editorial-policy`.
- Author profile block on every post and visible top-of-post affiliate disclosure when affiliate links exist.
- Optional Cloudflare Web Analytics beacon snippet via env var.

## 4. Non-Goals (Out of Scope)
- User authentication, comments database, admin CMS dashboard, or server-side APIs.
- Paid SaaS APIs, Cloudflare R2, D1, KV, or Workers for visitor traffic.
- Scraping behind logins or paywalls.

## 5. Acceptance Criteria
- `npm run pipeline:dry` produces a valid `.md` post, `<120 KB` WebP image, updated `posts-index.json`, and passes `npm run build` with 0 errors.
- Local Lighthouse audit scores >= 95 across all 4 categories.
- Zero Worker invocations occur during page visits.
