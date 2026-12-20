import {
  defineConfig,
  envField,
  fontProviders,
  svgoOptimizer,
} from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { rehypeHeadingIds, unified } from "@astrojs/markdown-remark";
import rehypeCallouts from "rehype-callouts";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
} from "@shikijs/transformers";
import { transformerFileName } from "./src/utils/transformers/fileName";
import { rehypeTableWrapper } from "./src/utils/rehypeTableWrapper";
import {
  inlineTocDeprecation,
  rehypeInlineToc,
} from "./src/utils/rehypeInlineToc";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import matter from "gray-matter";
import config from "./astro-paper.config";

function loadPostLastmodMap(): Map<string, string> {
  const map = new Map<string, string>();
  const postsDir = resolve(process.cwd(), "src/content/posts");
  try {
    for (const file of readdirSync(postsDir)) {
      if (!file.endsWith(".md") && !file.endsWith(".mdx")) continue;
      if (file.startsWith("_")) continue;
      const { data } = matter(readFileSync(resolve(postsDir, file), "utf8"));
      if (data.draft) continue;
      const slug =
        typeof data.slug === "string"
          ? data.slug
          : file.replace(/\.(md|mdx)$/i, "");
      const rawDate = data.modDatetime ?? data.pubDatetime;
      if (!rawDate) continue;
      const parsed = new Date(rawDate);
      if (!Number.isNaN(parsed.getTime())) {
        map.set(`/posts/${slug}/`, parsed.toISOString());
      }
    }
  } catch {
    // Keep sitemap build resilient if content dir is empty.
  }
  return map;
}

const postLastmodMap = loadPostLastmodMap();

export default defineConfig({
  output: "static",
  site: config.site.url,
  integrations: [
    mdx(),
    sitemap({
      filter: page => {
        if (/\/search\/?$/.test(page)) return false;
        if (config.features?.showArchives === false && /\/archives\/?$/.test(page)) {
          return false;
        }
        return true;
      },
      serialize: item => {
        try {
          const pathname = new URL(item.url).pathname;
          const lastmod = postLastmodMap.get(pathname);
          if (lastmod) item.lastmod = lastmod;
        } catch {
          // Ignore invalid URL formatting.
        }
        return item;
      },
    }),
    inlineTocDeprecation(),
  ],
  i18n: {
    locales: ["en"],
    defaultLocale: "en",
    routing: {
      prefixDefaultLocale: false,
    },
  },
  markdown: {
    // Deprecated: the theme no longer uses remark-toc or remark-collapse. They
    // stay in package.json so a customised config importing them still builds,
    // and are removed in v8.
    processor: unified({
      rehypePlugins: [
        rehypeHeadingIds,
        rehypeInlineToc,
        rehypeCallouts,
        rehypeTableWrapper,
      ],
    }),
    shikiConfig: {
      themes: { light: "min-light", dark: "night-owl" },
      defaultColor: false,
      wrap: false,
      transformers: [
        transformerFileName({ style: "v2", hideDot: false }),
        transformerNotationHighlight(),
        transformerNotationWordHighlight(),
        transformerNotationDiff({ matchAlgorithm: "v3" }),
      ],
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  fonts: [
    {
      name: "Inter",
      cssVariable: "--font-inter",
      provider: fontProviders.google(),
      fallbacks: ["system-ui", "-apple-system", "sans-serif"],
      weights: [400, 500, 600, 700],
      styles: ["normal"],
      formats: ["woff2"],
    },
    {
      name: "JetBrains Mono",
      cssVariable: "--font-jetbrains-mono",
      provider: fontProviders.google(),
      fallbacks: ["monospace"],
      weights: [400, 500, 700],
      styles: ["normal"],
      formats: ["woff2"],
    },
    {
      name: "Google Sans Code",
      cssVariable: "--font-google-sans-code",
      provider: fontProviders.google(),
      fallbacks: ["monospace"],
      weights: [400, 700],
      styles: ["normal"],
      formats: ["woff", "ttf"],
    },
  ],
  env: {
    schema: {
      PUBLIC_GOOGLE_SITE_VERIFICATION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_CF_WEB_ANALYTICS_TOKEN: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_CONTACT_FORM_URL: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
    },
  },
  experimental: {
    svgOptimizer: svgoOptimizer(),
  },
});
