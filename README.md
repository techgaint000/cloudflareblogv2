# OpenStackLab — Autonomous $0/mo Static AI Tech Blog

Fully static Astro blog (`satnaing/astro-paper` base) covering **Open-Source, Self-Hosted & Local AI Software**. Designed to run completely free with **no credit card**, **zero Cloudflare Worker invocations**, and **Direct Upload** to two Cloudflare Pages projects (works out of the box on `*.pages.dev` free subdomains and upgrades to a custom domain with one env var change).

## Architecture

- **Frontend:** Static Astro (`output: "static"`), Tailwind CSS v4, Pagefind client-side search, RSS, XML sitemap, `robots.txt`, JSON-LD (`TechArticle` / `Review` + `BreadcrumbList`), trust pages (`/about`, `/contact`, `/privacy-policy`, `/affiliate-disclosure`, `/editorial-policy`).
- **Automation:** GitHub Actions daily cron (`06:00 UTC`) ingests GitHub Trending, Hacker News `Show HN`, and Hugging Face trending models → deduplicates against `data/posts-index.json` → drafts via Gemini → Groq → Workers AI fallback → runs cliché & 6-gram anti-plagiarism gates → generates copyright-safe 1200×630 `<120 KB` WebP hero images (`flux-1-schnell` Apache 2.0 with local SVG/Resvg fallback) → builds & deploys via Wrangler Direct Upload → pings IndexNow → sends Discord/Telegram summary.
- **Zero paid Cloudflare services:** No R2, D1, KV, Pages Functions, or SSR.

## Local Commands

```bash
npm install
npm run dev                 # Local preview
npm run typecheck           # astro check && tsc --noEmit
npm run test                # Vitest unit + media WebP tests
npm run pipeline:dry -- --mock  # Full offline pipeline dry-run (no API keys)
npm run build               # Production static build + Pagefind indexing
```

## Free-Tier Setup Guide (Cloudflare Pages `.pages.dev`)

1. **Create two Cloudflare Pages Direct Upload projects** (Free account, no credit card):
   - Project 1 (blog site): e.g. `openstacklab` → `https://openstacklab.pages.dev`
   - Project 2 (image CDN): e.g. `openstacklab-images` → `https://openstacklab-images.pages.dev`
   - Use **Direct Upload** (do NOT connect Git to Cloudflare so builds never run there).
2. **Create a scoped Cloudflare API Token** (`My Profile -> API Tokens -> Create Custom Token`):
   - `Account -> Cloudflare Pages -> Edit`
   - `Account -> Workers AI -> Read`
3. **Add GitHub Repository Variables & Secrets** (`Settings -> Secrets and variables -> Actions`):

| Name | Type | Example / Notes |
| --- | --- | --- |
| `SITE_URL` | Variable | `https://openstacklab.pages.dev` (or custom domain later) |
| `IMAGE_CDN_URL` | Variable | `https://openstacklab-images.pages.dev` |
| `CF_BLOG_PROJECT` | Variable | `openstacklab` |
| `CF_IMAGES_PROJECT` | Variable | `openstacklab-images` |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Your Cloudflare Account ID |
| `CLOUDFLARE_API_TOKEN` | Secret | Scoped Pages:Edit + Workers AI:Read token |
| `GEMINI_API_KEY` | Secret | Free-tier Google AI Studio API key |
| `GROQ_API_KEY` | Secret | Optional free-tier Groq fallback key |
| `INDEXNOW_KEY` | Secret | Random 32-char hex string for Bing/IndexNow |
| `WEBHOOK_URL` | Secret | Optional Discord webhook or Telegram Bot sendMessage URL |
| `PUBLIC_GOOGLE_SITE_VERIFICATION` | Variable | Optional Google Search Console verification code |
| `PUBLIC_CF_WEB_ANALYTICS_TOKEN` | Variable | Optional free Cloudflare Web Analytics beacon token |
| `PUBLIC_CONTACT_FORM_URL` | Variable | Optional FormSubmit endpoint (`https://formsubmit.co/...`) |

4. **Test with `workflow_dispatch`:** Open the **Actions** tab → **Daily Publish Pipeline** → enable `dry_run` & `mock_mode` first, verify green, then run live.

## SEO Note on `.pages.dev` vs Custom Domain

- Everything works at $0/month on `*.pages.dev` right away (canonical URLs, sitemap, RSS, robots.txt, JSON-LD, Pagefind search, and IndexNow are all generated strictly from `SITE_URL`).
- Google **does** index `.pages.dev`, and clean technical content + internal links + speed can rank for long-tail queries. However, for maximum domain authority, trust, and Google AdSense eligibility, connect a custom root domain later and update only `SITE_URL` and `IMAGE_CDN_URL`.

## Customization

- Edit `config/brand.json` for site name, author bio, voice, banned clichés, and target topics.
- Edit `config/affiliates.json` with your real affiliate referral URLs before publishing live.
- Update the email placeholder in `astro-paper.config.ts` and `src/pages/contact.astro` (or configure `PUBLIC_CONTACT_FORM_URL`).
