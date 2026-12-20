# System Architecture & Technical Specification

## 1. High-Level Data Flow
```text
[GitHub Actions Daily Cron (06:00 UTC)]
   │
   ├─► 1. Ingest (GitHub API + HN Algolia + Hugging Face API)
   ├─► 2. Deduplicate & Score (vs data/posts-index.json)
   ├─► 3. Research (Fetch repo README, releases, license, model card)
   ├─► 4. Draft → Humanize → Plagiarism Check (Gemini → Groq → Workers AI)
   ├─► 5. Generate & Compress Hero WebP (Workers AI flux-1-schnell → Satori fallback + sharp)
   ├─► 6. Write Post (.md) + Update data/posts-index.json
   ├─► 7. Verify (`npm run typecheck && npm run build`)
   ├─► 8. Direct Upload Deploy:
   │       ├─► `media/` → Cloudflare Pages Project 2 (`img.yourdomain.com`)
   │       └─► `dist/`  → Cloudflare Pages Project 1 (`yourdomain.com`)
   ├─► 9. Commit `.md`, `data/posts-index.json`, & `media/` back to Git
   └─► 10. Ping IndexNow + Send Discord/Telegram Webhook Alert
```

## 2. Repository Structure
```text
.
├── AGENTS.md
├── .agents/
│   └── rules/
│       ├── pipeline.md
│       └── frontend.md
├── .github/
│   └── workflows/
│       ├── daily-publish.yml       # Scheduled daily generation + Direct Upload deploy
│       ├── ci-verify.yml           # PR/push typecheck + test + astro build
│       └── monthly-refresh.yml     # Updates star counts & stale review dates
├── config/
│   ├── brand.json                  # Voice, banned clichés, niche pillars
│   └── affiliates.json             # Affiliate catalog mapped by tags
├── data/
│   └── posts-index.json            # Lightweight search/dedup/internal-link index
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DESIGN.md
│   ├── PLAN.md
│   └── MEMORY.md
├── media/                          # Compressed WebP images organized by YYYY/MM/
├── public/
│   ├── robots.txt
│   └── <indexnow-key>.txt
├── scripts/
│   ├── pipeline.ts                 # Orchestrator entry point (`--dry-run`, `--mock` supported)
│   ├── sources/
│   │   ├── github.ts
│   │   ├── hackernews.ts
│   │   └── huggingface.ts
│   ├── ai/
│   │   ├── router.ts               # Gemini -> Groq -> Workers AI fallback client
│   │   ├── prompts.ts              # Outline, draft, humanizer prompts
│   │   └── quality-gate.ts         # Zod, word count, cliché filter, 6-gram overlap
│   ├── media/
│   │   ├── generate-hero.ts        # Workers AI flux-1-schnell + Satori fallback + sharp WebP
│   │   └── satori-card.ts
│   ├── publish/
│   │   ├── internal-links.ts
│   │   ├── affiliates.ts
│   │   ├── indexnow.ts
│   │   └── notify.ts               # Discord / Telegram webhook sender
│   └── tests/
│       └── quality-gate.test.ts
└── src/                            # AstroPaper static frontend
```

## 3. Schemas

### A. Blog Post Frontmatter (Zod-Validated)
```yaml
title: string              # 45-65 chars, SEO optimized
description: string        # 120-160 chars
pubDatetime: ISO8601Date
modDatetime: ISO8601Date | optional
author: string
slug: string               # kebab-case
postType: "review" | "comparison" | "alternatives" | "guide"
featured: boolean
draft: boolean
tags: string[]             # 3-5 lowercase tags
heroImage: string          # Full URL: https://img.yourdomain.com/YYYY/MM/slug.webp
heroAlt: string
sourceUrls: string[]       # Primary GitHub/HN/HF URLs cited
hasAffiliates: boolean
rating:                    # Required only if postType === "review"
  score: number            # 1.0 - 5.0
  pros: string[]
  cons: string[]
```

### B. `data/posts-index.json`
```json
[
  {
    "slug": "ollama-vs-lm-studio-2026",
    "title": "Ollama vs LM Studio: Which Local LLM Runner Fits 8GB VRAM?",
    "postType": "comparison",
    "tags": ["local-llm", "ollama", "lm-studio"],
    "canonicalSource": "https://github.com/ollama/ollama",
    "pubDatetime": "2026-12-20T06:00:00Z",
    "summary": "Head-to-head comparison of memory overhead, CLI workflows, and GGUF quantization."
  }
]
```

### C. `config/affiliates.json`
```json
{
  "providers": [
    {
      "id": "hostinger-vps",
      "name": "Hostinger KVM VPS",
      "url": "https://example.com/ref/hostinger",
      "tags": ["self-hosted", "docker", "vps", "linux"],
      "pitch": "Budget-friendly KVM VPS with one-click Docker templates."
    },
    {
      "id": "digitalocean",
      "name": "DigitalOcean Droplets",
      "url": "https://example.com/ref/digitalocean",
      "tags": ["self-hosted", "cloud", "vps", "devops"],
      "pitch": "Predictable developer-focused cloud droplets for production self-hosting."
    },
    {
      "id": "n8n-cloud",
      "name": "n8n Cloud",
      "url": "https://example.com/ref/n8n",
      "tags": ["automation", "ai-agents", "workflows"],
      "pitch": "Managed hosting for n8n workflows if you want zero server maintenance."
    }
  ]
}
```

## 4. Environment Variables & GitHub Secrets
- `SITE_URL` — e.g. `https://yourdomain.com`
- `IMAGE_CDN_URL` — e.g. `https://img.yourdomain.com`
- `CLOUDFLARE_API_TOKEN` — Scoped to `Cloudflare Pages: Edit` + `Workers AI: Read`
- `CLOUDFLARE_ACCOUNT_ID`
- `CF_BLOG_PROJECT` — Name of Pages Project 1
- `CF_IMAGES_PROJECT` — Name of Pages Project 2
- `GEMINI_API_KEY` + optional `GEMINI_MODEL` (default: `gemini-2.5-flash`)
- `GROQ_API_KEY` + optional `GROQ_MODEL` (default: `llama-3.3-70b-versatile`)
- `WORKERS_AI_TEXT_MODEL` (default: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`)
- `WORKERS_AI_IMAGE_MODEL` (default: `@cf/black-forest-labs/flux-1-schnell`)
- `INDEXNOW_KEY` — 32-char hex string matching `public/<INDEXNOW_KEY>.txt`
- `WEBHOOK_URL` — Discord or Telegram notification endpoint
- `PUBLIC_CF_WEB_ANALYTICS_TOKEN` — Optional free Cloudflare Web Analytics token
- `GITHUB_TOKEN` — Provided automatically by GitHub Actions
