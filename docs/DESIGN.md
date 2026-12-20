# Design System & UX Specification

## 1. Visual Aesthetic
- **Direction:** Crisp, technical, developer-first editorial publication (high readability, fast scanning, zero clutter).
- **Base Theme:** Customize `satnaing/astro-paper` with refined typography, review cards, and comparison tables.

## 2. Color Tokens (CSS Variables)
| Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--bg` | `#FAFBFD` | `#0D1117` | Page background |
| `--surface` | `#FFFFFF` | `#161B22` | Cards, callouts, tables |
| `--border` | `#E2E8F0` | `#30363D` | Dividers, code borders |
| `--text-primary` | `#0F172A` | `#E6EDF3` | Headings & body |
| `--text-muted` | `#475569` | `#8B949E` | Metadata, captions |
| `--accent` | `#0F766E` | `#2DD4BF` | Links, active badges, CTAs |
| `--pro` | `#15803D` | `#4ADE80` | Pros list checkmarks |
| `--con` | `#B91C1C` | `#F87171` | Cons list icons |

## 3. Typography & Layout
- **Headings:** `Inter` or system UI geometric sans (`700`, tight tracking `-0.02em`).
- **Body:** System UI sans (`17px` desktop / `16px` mobile, line-height `1.7`, max measure `72ch`).
- **Code/Specs:** `JetBrains Mono` / monospace (`14px`) with copy-to-clipboard button on code blocks.
- **Responsive Breakpoints:** Mobile `<640px`, Tablet `640px–1024px`, Desktop `>1024px`.

## 4. Custom Reusable Astro Components
- **`DisclosureBanner.astro`:** Subtle muted top banner rendered automatically when `hasAffiliates === true`.
- **`ReviewBox.astro`:** Two-column Pros / Cons card + numeric rating pill + hardware/VPS requirements summary (for `postType: "review"`).
- **`ComparisonTable.astro`:** Horizontally scrollable wrapper for Markdown tables on mobile with sticky first column.
- **`AffiliateCard.astro`:** Clean, non-spammy bordered box with `rel="sponsored noopener noreferrer"` CTA button.
- **`SourceCitationBox.astro`:** Bottom-of-post "Sources & Verification" list linking directly to the exact GitHub repo, release tag, or Hugging Face model card.
- **`AuthorCard.astro`:** Compact E-E-A-T bio strip at post footer.

## 5. Image & Hero Specs
- **Hero Dimensions:** `1200 × 630` (1.91:1 aspect ratio—works for both article header and Open Graph `og:image`).
- **FLUX Prompt Style:** Minimalist dark-mode isometric 3D / geometric tech illustration, deep teal and slate palette, subtle lighting, **strictly no text, no letters, no logos, no human hands**.
- **Satori Fallback Card:** Dark `#0D1117` canvas, subtle grid background, teal category pill, crisp bold post title, and domain watermark.
