import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import matter from "gray-matter";
import { z } from "zod";
import {
  BLOG_POSTS_DIR,
  getSiteUrl,
  loadAffiliatesConfig,
  loadBrandConfig,
  loadPostsIndex,
  POSTS_INDEX_PATH,
  type PostIndexEntry,
} from "./lib/config.js";
import { filterAndScoreCandidates } from "./lib/dedup.js";
import { createMockCandidate, gatherAllCandidates } from "./sources/index.js";
import type { PostTemplateType, ResearchCandidate } from "./sources/types.js";
import { generateWithFallback } from "./ai/router.js";
import {
  buildDraftPrompt,
  buildHumanizerPrompt,
  buildOutlinePrompt,
} from "./ai/prompts.js";
import {
  countWords,
  FrontmatterSchema,
  runQualityGate,
  stripStockCliches,
  type PostFrontmatter,
} from "./ai/quality-gate.js";
import { generateHeroImage } from "./media/generate-hero.js";
import { injectInternalLinks } from "./publish/internal-links.js";
import { matchAffiliatesByTags } from "./publish/affiliates.js";
import { pingIndexNow } from "./publish/indexnow.js";
import { sendWebhookNotification } from "./publish/notify.js";

const TEMPLATE_ROTATION: PostTemplateType[] = [
  "review",
  "comparison",
  "alternatives",
  "guide",
];

const OutlineSchema = z.object({
  title: z.string().min(10),
  description: z.string().min(40),
  slug: z.string().min(3),
  tags: z.array(z.string()).min(1),
  keyFacts: z.array(z.string()).default([]),
  sections: z
    .array(z.object({ heading: z.string(), bullets: z.array(z.string()) }))
    .default([]),
  rating: z
    .object({
      score: z.number().min(1).max(5),
      pros: z.array(z.string()).min(1),
      cons: z.array(z.string()).min(1),
      requirements: z.string().optional(),
    })
    .nullable()
    .optional(),
});

function parseArgs(argv: string[]) {
  const dryRun = argv.includes("--dry-run");
  const mock = argv.includes("--mock");
  const typeArg = argv.find(a => a.startsWith("--type="))?.split("=")[1];
  const explicitType = TEMPLATE_ROTATION.includes(typeArg as PostTemplateType)
    ? (typeArg as PostTemplateType)
    : undefined;
  return { dryRun, mock, explicitType };
}

function toKebabSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function clampLength(text: string, min: number, max: number, pad: string): string {
  let out = text.trim().replace(/\s+/g, " ");
  if (out.length < min) out = `${out} ${pad}`.trim();
  if (out.length > max) {
    out = out.slice(0, max - 1).replace(/\s+\S*$/, "").trim();
  }
  return out;
}

function buildMockArticle(
  candidate: ResearchCandidate,
  template: PostTemplateType
): {
  outline: z.infer<typeof OutlineSchema>;
  body: string;
} {
  const title = clampLength(
    `${candidate.name} ${template === "review" ? "Review" : "Guide"}: Practical Self-Hosted AI Setup`,
    45,
    65,
    "for Developers"
  );
  const description = clampLength(
    `Technical ${template} of ${candidate.name}: architecture overview, Docker Compose deployment, security hardening, hardware sizing, and honest trade-offs.`,
    120,
    160,
    "Verified from upstream documentation."
  );

  const outline: z.infer<typeof OutlineSchema> = {
    title,
    description,
    slug: toKebabSlug(`${candidate.name}-${template}-self-hosted`),
    tags: candidate.tags.slice(0, 4),
    keyFacts: [
      `License: ${candidate.metadata.license ?? "MIT"}`,
      `Primary language: ${candidate.metadata.language ?? "Python"}`,
    ],
    sections: [],
    rating:
      template === "review"
        ? {
            score: 4.5,
            pros: [
              "Straightforward Docker Compose deployment with persistent storage volumes.",
              "Connects cleanly to local Ollama instances and OpenAI-compatible endpoints.",
              "Active open-source maintenance with clear release versioning.",
            ],
            cons: [
              "Requires placing a reverse proxy in front before exposing externally.",
              "Memory usage grows quickly when indexing large local document sets.",
            ],
            requirements: "2 vCPU, 4GB RAM minimum (8GB+ recommended with RAG enabled)",
          }
        : null,
  };

  const sections = [
    `## What ${candidate.name} Solves

Self-hosting language models is easy enough from a terminal, yet teams and solo builders quickly hit friction once they want shared prompt history, document upload workflows, and role-based access. ${candidate.name} wraps those missing application features in a single web stack that runs inside your own network boundary.

Rather than locking prompts inside a hosted SaaS workspace, every conversation and configuration file stays on storage you control. That makes auditing easier and eliminates surprise seat pricing when more developers connect to a shared homelab box.`,
    `## Core Capabilities & Architecture

The repository pairs a Python-backed service layer with a browser interface designed for both local runtimes and external OpenAI-compatible endpoints. Deployment centers on Docker images, meaning updates follow predictable container pulls instead of brittle host-level virtual environments.

| Dimension | Details |
| --- | --- |
| Primary Source | ${candidate.canonicalUrl} |
| License | ${candidate.metadata.license ?? "Verify in repo"} |
| Primary Language | ${candidate.metadata.language ?? "Multi-language"} |
| Latest Release | ${candidate.metadata.latestRelease ?? "Check GitHub releases"} |
| Recommended Runtime | Docker Compose on Linux VPS or homelab host |

Because the application communicates over HTTP APIs, you can point it at a local Ollama daemon sitting on another workstation while keeping the frontend reachable over a private Tailscale or WireGuard mesh.`,
    `## Resource Sizing & Hardware Baseline

Before spinning up containers, size CPU, RAM, and disk space separately from your LLM inference backend. The web UI itself stays modest at idle, while optional document parsing and embedding models drive peak memory spikes.

- **Lightweight UI only:** 2 vCPU and 2GB–4GB RAM handle small personal setups cleanly when inference runs on a separate GPU server.
- **UI plus local document RAG:** Allocate 4GB–8GB RAM and SSD storage so vector indexing and database writes stay responsive.
- **All-in-one GPU host:** Plan for 16GB+ system RAM alongside an 8GB–24GB VRAM card if both quantized model weights and the web frontend share one machine.

Keep persistent volumes on NVMe or SSD storage so SQLite reads and embedding lookups never stall behind slow spinning disks.`,
    `## Docker Compose Deployment Walkthrough

Create a dedicated directory on your Linux host and store configuration in a reproducible Compose file rather than long one-off shell flags.

\`\`\`yaml
services:
  open-webui:
    image: ghcr.io/open-webui/open-webui:main
    container_name: open-webui
    restart: unless-stopped
    ports:
      - "127.0.0.1:3000:8080"
    volumes:
      - webui_data:/app/backend/data
    environment:
      - OLLAMA_BASE_URL=http://host.docker.internal:11434

volumes:
  webui_data:
\`\`\`

Bind the published port to \`127.0.0.1\` rather than \`0.0.0.0\`. That guarantees the container is reachable only through your local reverse proxy or VPN tunnel instead of leaking straight onto a public VPS interface.

Start the stack and watch initial startup logs until migrations finish:

\`\`\`bash
docker compose up -d
docker compose logs -f --tail=50
\`\`\``,
    `## Security Hardening Checklist

Treating an internal AI portal casually invites unauthorized API spend or exposed private documents. Apply four baseline guardrails immediately after first boot:

- **Terminate TLS upstream:** Put Caddy, Nginx, or Traefik in front with automatic HTTPS certificates and HSTS enabled.
- **Lock down registrations:** Create your primary administrator account first, then disable open public sign-ups in workspace settings.
- **Restrict outbound API keys:** Store third-party tokens with tight spending caps and rotate them whenever team members leave.
- **Schedule volume backups:** Snapshot the mounted data volume nightly to encrypted off-host storage and test restoring into a staging container once per month.

Those four steps eliminate the vast majority of real-world misconfigurations seen on freshly provisioned self-hosted servers.`,
    `## Honest Trade-Offs & Limitations

Every self-hosted platform trades zero subscription cost for ongoing maintenance time. You own container upgrades, breaking schema migrations, disk monitoring, and host patching.

- **Document indexing overhead:** Large PDF collections push memory consumption up noticeably compared with a bare CLI prompt loop.
- **Multi-user scaling:** Small teams work smoothly on a single instance, whereas heavy concurrent usage demands external Postgres tuning and careful worker limits.
- **Fast release cadence:** Check upstream release notes before jumping major tags in case environment variables or default flags change.

Verify current license terms and compatibility flags directly on the linked repository before deploying into regulated environments.`,
    `## Upgrade & Maintenance Routine

Pin explicit container tags instead of floating \`main\` builds on shared machines where unexpected restarts disrupt daily work. Keep a short text log of environment overrides beside your Compose file so rebuilding on a fresh VPS takes minutes rather than hours.

\`\`\`bash
docker compose pull
docker compose up -d
docker image prune -f
\`\`\`

Before running upgrades, copy the data volume archive locally so rolling back a faulty release stays a single command.`,
    `## Who Should Run ${candidate.name}

Pick this stack if you already run local models or developer API keys and want a unified self-hosted interface with persistent history, document context, and user controls. Skip it if you live exclusively inside your editor or terminal—direct CLI tools consume fewer resources and leave a smaller operational footprint.

Overall, ${candidate.name} delivers strong engineering practicality for developers who value data ownership and predictable Docker-based operations.`,
    `## Backup & Disaster Recovery Strategy

Treating persistent chat history, system prompts, and uploaded reference files as disposable state eventually leads to painful rebuilds after a host migration or failed disk. Keep recovery boring by separating stateless container configuration from stateful volume data.

- **Configuration files:** Track \`docker-compose.yml\`, reverse proxy rules, and non-secret environment templates inside a private Git repository so any fresh Linux VPS reproduces your exact service topology.
- **Database and volume snapshots:** Run a scheduled nightly cron job that flushes the backend database cleanly before archiving the mounted data volume with \`tar\` and encrypting it with \`age\` or \`gpg\`.
- **Restore drills:** Test unpacking one encrypted backup into a temporary container on a separate port at least once per quarter. An untested archive only proves that a file exists, not that migrations or file permissions still match your deployed version.

When moving between cloud providers, verify file ownership UIDs on the mounted volume before starting the new stack. Mismatched permissions account for most silent startup failures after rsync-based server transfers.`,
    `## Monitoring, Logs & Day-Two Operations

Once the container passes initial testing, put lightweight observability in place so storage exhaustion or memory spikes surface before users report timeouts. You do not need a heavy telemetry cluster to monitor a single-node self-hosted deployment reliably.

Configure Docker log rotation inside your Compose file or daemon settings so verbose request logs never fill the root SSD partition:

- Cap container logs at three rotated files of 10MB each to keep disk utilization predictable.
- Track memory headroom when background PDF parsing or embedding workers kick in simultaneously.
- Pair a simple external HTTP health ping against your reverse proxy login route with an alert webhook for unexpected downtime.

Check container restart counts weekly after routine OS security updates. Rapid restart loops almost always point to a changed environment variable name, an exhausted disk volume, or an unreachable local inference endpoint.`,
    `## Comparing Self-Hosted vs Managed AI Frontends

Deciding between self-hosting on your own hardware or paying for a managed SaaS frontend comes down to privacy rules, usage predictability, and operational bandwidth.

Managed platforms remove TLS setup, patching, and backup scripting at the expense of recurring per-seat fees and external data residency. Self-hosting replaces seat pricing with fixed VPS or electricity costs and guarantees that internal documents, prompt logs, and model routing rules never leave your chosen network boundary.

For solo developers, homelab builders, and privacy-sensitive small teams, deploying behind Docker Compose on a single mid-tier host or local workstation hits the clearest sweet spot between control and maintenance effort. Larger organizations with strict uptime SLAs should weigh whether they have dedicated staff to own upgrades and incident response before migrating every team workflow off managed services.`,
  ];

  return { outline, body: sections.join("\n\n") };
}

function extractJsonObject(raw: string): string {
  const stripped = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return stripped.slice(start, end + 1);
  }
  return stripped;
}

async function runPipeline(): Promise<void> {
  const startedAt = Date.now();
  const { dryRun, mock, explicitType } = parseArgs(process.argv.slice(2));
  const brand = loadBrandConfig();
  const affiliates = loadAffiliatesConfig();
  const index = loadPostsIndex();

  const template: PostTemplateType =
    explicitType ?? TEMPLATE_ROTATION[index.length % TEMPLATE_ROTATION.length];

  console.log(
    `[pipeline] Starting (template=${template}, dryRun=${dryRun}, mock=${mock})`
  );

  // 1. Discover & score candidate
  let candidate: ResearchCandidate;
  if (mock) {
    candidate = createMockCandidate();
  } else {
    const rawCandidates = await gatherAllCandidates();
    const ranked = filterAndScoreCandidates(rawCandidates, index, affiliates);
    if (ranked.length === 0) {
      throw new Error("No fresh, non-duplicate candidates found across sources.");
    }
    candidate = ranked[0];
  }

  console.log(
    `[pipeline] Selected candidate: ${candidate.name} (${candidate.canonicalUrl})`
  );

  // 2. 3-Pass Generation (Outline -> Grounded Draft -> Humanizer)
  let outline: z.infer<typeof OutlineSchema>;
  let bodyMarkdown: string;
  let providerUsed = "mock";

  if (mock) {
    const mocked = buildMockArticle(candidate, template);
    outline = mocked.outline;
    bodyMarkdown = mocked.body;
  } else {
    const outlinePrompt = buildOutlinePrompt(candidate, template, brand, index);
    const outlineRes = await generateWithFallback({
      ...outlinePrompt,
      jsonMode: true,
      temperature: 0.3,
    });
    providerUsed = outlineRes.provider;

    const cleanedJson = extractJsonObject(outlineRes.text);
    console.log(`[pipeline] Outline ready via ${outlineRes.provider} (${outlineRes.model})`);
    outline = OutlineSchema.parse(JSON.parse(cleanedJson));

    const draftPrompt = buildDraftPrompt(
      candidate,
      template,
      brand,
      JSON.stringify(outline, null, 2)
    );
    const draftRes = await generateWithFallback({
      ...draftPrompt,
      temperature: 0.55,
    });
    providerUsed = `${draftRes.provider} (${draftRes.model})`;
    const draftClean = stripStockCliches(draftRes.text);
    const draftWords = countWords(draftClean);
    console.log(`[pipeline] Draft ready via ${providerUsed} (${draftWords} words)`);

    const humanizerPrompt = buildHumanizerPrompt(draftRes.text, brand);
    const humanizedRes = await generateWithFallback({
      ...humanizerPrompt,
      temperature: 0.4,
    });
    const humanizedClean = stripStockCliches(humanizedRes.text);
    const humanizedWords = countWords(humanizedClean);
    console.log(`[pipeline] Humanized ready via ${humanizedRes.provider} (${humanizedRes.model}) (${humanizedWords} words)`);

    // Guard against over-eager summarization in the humanizer pass.
    if (humanizedWords < 900 && draftWords >= humanizedWords) {
      console.warn(
        `[pipeline] Humanizer shortened draft (${humanizedWords} < ${draftWords} words); keeping fuller draft.`
      );
      bodyMarkdown = draftClean;
    } else {
      bodyMarkdown = humanizedClean;
    }
  }

  // 3. Inject internal links & evaluate affiliates
  const pubDate = new Date();
  const slug = toKebabSlug(outline.slug || `${candidate.name}-${template}`);
  const tags = Array.from(
    new Set(outline.tags.map(t => toKebabSlug(t)).filter(Boolean))
  ).slice(0, 5);
  while (tags.length < 3) {
    for (const fallbackTag of ["self-hosted", "open-source", "local-llm"]) {
      if (!tags.includes(fallbackTag)) tags.push(fallbackTag);
      if (tags.length >= 3) break;
    }
  }

  const linked = injectInternalLinks(bodyMarkdown, slug, tags, index, 4);
  bodyMarkdown = linked.markdown;

  const matchedAffiliates = matchAffiliatesByTags(tags, affiliates);
  const hasAffiliates = matchedAffiliates.length > 0;

  // 4. Generate & compress hero WebP (1200x630, <120 KB)
  const hero = await generateHeroImage({
    slug,
    title: outline.title,
    postType: template,
    siteName: brand.siteName,
    pubDate,
    mock,
  });

  // 5. Build & validate frontmatter
  const title = clampLength(outline.title, 45, 65, "for Self-Hosters");
  const description = clampLength(
    outline.description,
    120,
    160,
    "Practical technical breakdown grounded in primary documentation."
  );

  const frontmatter: PostFrontmatter = FrontmatterSchema.parse({
    title,
    description,
    pubDatetime: pubDate.toISOString(),
    author: brand.author.name,
    slug,
    postType: template,
    featured: false,
    draft: false,
    tags,
    heroImage: hero.publicUrl,
    heroAlt: `Editorial dark-mode illustration for ${title}`,
    sourceUrls: candidate.sourceUrls,
    hasAffiliates,
    ...(template === "review" && outline.rating
      ? {
          rating: {
            score: outline.rating.score,
            pros: outline.rating.pros,
            cons: outline.rating.cons,
            requirements: outline.rating.requirements,
          },
        }
      : {}),
  });

  // 6. Pre-publish quality gate (with 1 automatic repair pass when using live LLMs)
  let gate = runQualityGate({
    frontmatter,
    markdownBody: bodyMarkdown,
    sourceText: candidate.sourceText,
    bannedCliches: brand.bannedCliches,
    existingSlugs: index.map(e => e.slug),
    heroExists: existsSync(hero.filePath),
  });

  if (!gate.passed && !mock) {
    console.warn("[pipeline] Initial quality gate failed, attempting 1 repair pass:", gate.errors);
    const repairRes = await generateWithFallback({
      system: [
        "You are a technical editor repairing a Markdown blog post to pass strict QA.",
        "Fix every reported issue below while preserving factual accuracy and Markdown structure.",
        "Keep word count strictly between 1,050 and 1,650 words (expand thin sections with concrete practical details, never fabricate benchmarks).",
        `Eliminate all banned clichés: ${brand.bannedCliches.join(", ")}.`,
        "Return ONLY the repaired Markdown body (no commentary, no frontmatter, no H1).",
      ].join("\n"),
      prompt: `Issues to fix:\n- ${gate.errors.join("\n- ")}\n\nArticle body:\n${bodyMarkdown}`,
      temperature: 0.4,
    });
    bodyMarkdown = stripStockCliches(repairRes.text);
    gate = runQualityGate({
      frontmatter,
      markdownBody: bodyMarkdown,
      sourceText: candidate.sourceText,
      bannedCliches: brand.bannedCliches,
      existingSlugs: index.map(e => e.slug),
      heroExists: existsSync(hero.filePath),
    });
  }

  console.log("[pipeline] Quality gate metrics:", gate.metrics);
  if (!gate.passed) {
    throw new Error(`Quality gate FAILED:\n- ${gate.errors.join("\n- ")}`);
  }

  // 7. Write outputs
  const fullMarkdown = matter.stringify(`${bodyMarkdown.trim()}\n`, frontmatter);
  const postFilePath = resolve(BLOG_POSTS_DIR, `${slug}.md`);
  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  const postUrl = `${getSiteUrl()}/posts/${slug}/`;

  if (dryRun) {
    console.log(`[pipeline] DRY-RUN SUCCESS in ${elapsedSec}s`);
    console.log(`  Would write post: ${postFilePath}`);
    console.log(`  Generated hero:   ${hero.filePath} (${(hero.bytes / 1024).toFixed(1)} KB, ${hero.generator})`);
    console.log(`  Provider:         ${providerUsed}`);
    console.log(`  Words:            ${gate.metrics.wordCount}`);
    console.log(`  6-gram overlap:   ${(gate.metrics.maxNgramOverlap * 100).toFixed(1)}%`);
    console.log(`  Affiliates:       ${matchedAffiliates.map(a => a.id).join(", ") || "none"}`);
    return;
  }

  mkdirSync(BLOG_POSTS_DIR, { recursive: true });
  writeFileSync(postFilePath, fullMarkdown, "utf8");

  const nextEntry: PostIndexEntry = {
    slug,
    title: frontmatter.title,
    postType: template,
    tags: frontmatter.tags,
    canonicalSource: candidate.canonicalUrl,
    pubDatetime: frontmatter.pubDatetime,
    summary: frontmatter.description,
  };
  writeFileSync(
    POSTS_INDEX_PATH,
    `${JSON.stringify([nextEntry, ...index], null, 2)}\n`,
    "utf8"
  );

  // Only ping IndexNow / send notification when explicitly not dry-running
  await pingIndexNow([postUrl]);
  await sendWebhookNotification({
    title: `Published: ${frontmatter.title}`,
    body: `Provider: ${providerUsed} | Words: ${gate.metrics.wordCount} | Hero: ${(hero.bytes / 1024).toFixed(1)} KB (${hero.generator}) | Time: ${elapsedSec}s`,
    url: postUrl,
    status: "success",
  });

  console.log(`[pipeline] Published ${postFilePath} in ${elapsedSec}s`);
}

runPipeline().catch(async err => {
  const message = err instanceof Error ? err.stack ?? err.message : String(err);
  console.error("[pipeline] FATAL:", message);
  await sendWebhookNotification({
    title: "Daily Blog Pipeline Failed",
    body: message.slice(0, 1400),
    status: "failure",
  }).catch(() => {});
  process.exit(1);
});
