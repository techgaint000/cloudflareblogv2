import { defineAstroPaperConfig } from "./src/types/config";
import brand from "./config/brand.json";

const siteUrl = (
  process.env.SITE_URL || "https://openstacklab.pages.dev"
).replace(/\/+$/, "");

export default defineAstroPaperConfig({
  site: {
    url: `${siteUrl}/`,
    title: brand.siteName,
    description: brand.tagline,
    author: brand.author.name,
    profile: `${siteUrl}/about/`,
    ogImage: "default-og.jpg",
    lang: "en",
    timezone: "UTC",
    dir: "ltr",
  },
  posts: {
    perPage: 10,
    perIndex: 6,
  },
  features: {
    lightAndDarkMode: true,
    dynamicOgImage: true,
    showArchives: true,
    showBackButton: true,
    editPost: {
      enabled: false,
    },
    search: "pagefind",
    toc: true,
  },
  socials: [
    {
      name: "github",
      url: "https://github.com/openstacklab",
      linkTitle: `${brand.siteName} on GitHub`,
    },
    {
      name: "mail",
      url: "mailto:hello@openstacklab.example",
      linkTitle: `Email ${brand.siteName}`,
    },
  ],
  shareLinks: [
    { name: "x", url: "https://x.com/intent/post?url=" },
    { name: "linkedin", url: "https://www.linkedin.com/sharing/share-offsite/?url=" },
    { name: "facebook", url: "https://www.facebook.com/sharer.php?u=" },
    { name: "telegram", url: "https://t.me/share/url?url=" },
    { name: "whatsapp", url: "https://wa.me/?text=" },
    { name: "mail", url: "mailto:?subject=Check%20out%20this%20guide&body=" },
  ],
});
