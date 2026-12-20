---
trigger: glob
globs: "src/**, public/**, astro.config.*"
description: "Rules for static Astro frontend, SEO metadata, JSON-LD schema, Pagefind search, accessibility, and styling."
---

# Frontend & SEO Rules

## Static-First Constraints
- Keep `output: 'static'` in `astro.config.*`. Never add `@astrojs/cloudflare` SSR adapter or `functions/`.
- Use `Pagefind` built at post-build (`npx pagefind --site dist`) for client-side search.
- Use FormSubmit (or static `mailto:` fallback) for the Contact page—zero backend form handlers.

## SEO & Structured Data
- Every blog post MUST output valid JSON-LD: `TechArticle` or `Review` (when `postType === 'review'`), plus `BreadcrumbList`.
- Render canonical URLs strictly pointing to `SITE_URL` (never `.pages.dev`).
- Generate `sitemap-index.xml`, `rss.xml`, `robots.txt`, and `public/<INDEXNOW_KEY>.txt` at build time.
- All external affiliate links MUST include `rel="sponsored noopener noreferrer"` and `target="_blank"`.

## UI & Performance
- Follow tokens and layout specs in `docs/DESIGN.md`; do not invent ad-hoc color values.
- Every image MUST include explicit `width`, `height`, `alt`, and `loading="lazy"` (except hero image: `loading="eager"` and `fetchpriority="high"`).
- Respect `prefers-reduced-motion`. Maintain Lighthouse >= 95 across Performance, Accessibility, Best Practices, and SEO.
