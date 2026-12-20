import type { BrandConfig, PostIndexEntry } from "../lib/config.js";
import type { PostTemplateType, ResearchCandidate } from "../sources/types.js";

const TEMPLATE_GUIDELINES: Record<PostTemplateType, string> = {
  review:
    "Write a deep-dive technical review with: Quick Verdict, Architecture & Features, Resource/VPS Requirements, Deployment Overview (Docker Compose or CLI), Trade-offs & Limitations, and Who Should Use It. Include a JSON rating block (score 1.0-5.0, pros[], cons[], requirements).",
  comparison:
    "Write a head-to-head comparison (`[Candidate] vs [Best Alternative]`) with: Summary Verdict, a clean Markdown comparison table covering License, Setup, Memory Footprint, API Compatibility, and Best For, plus deep sections on Workflow Differences and Which to Pick.",
  alternatives:
    "Write `Best Open-Source Alternatives to [Popular Paid SaaS in this category]`, featuring the candidate prominently with a Quick-Pick Markdown matrix, Self-Hosting Effort notes, Migration Considerations, and Honest Caveats.",
  guide:
    "Write a practical `How to Self-Host [Candidate]` tutorial with: Prerequisites & Hardware Sizing, Step-by-Step Docker Compose Configuration, Security Hardening (reverse proxy, auth, backups), Troubleshooting Notes, and Next Steps.",
};

export function buildOutlinePrompt(
  candidate: ResearchCandidate,
  template: PostTemplateType,
  brand: BrandConfig,
  existingPosts: PostIndexEntry[]
): { system: string; prompt: string } {
  const internalCandidates = existingPosts
    .slice(0, 8)
    .map(p => `- "${p.title}" (/posts/${p.slug}/) [${p.tags.join(", ")}]`)
    .join("\n");

  const system = [
    `You are the senior technical editor for ${brand.siteName} (${brand.tagline}).`,
    "Return ONLY valid JSON matching the requested outline schema.",
    "Never invent benchmark numbers, fake pricing, or unverified specs. Use only facts present in the source notes.",
  ].join("\n");

  const prompt = [
    `Post template: ${template}`,
    `Template requirement: ${TEMPLATE_GUIDELINES[template]}`,
    `Voice rules:\n- ${brand.tone.join("\n- ")}`,
    `Banned clichés (NEVER use): ${brand.bannedCliches.join(", ")}`,
    "",
    "Candidate Facts (grounding source — do not fabricate outside these facts):",
    candidate.sourceText.slice(0, 4500),
    "",
    internalCandidates
      ? `Existing blog posts eligible for internal links:\n${internalCandidates}`
      : "Existing blog posts: none yet.",
    "",
    "Output JSON shape:",
    `{
  "title": "SEO title between 45 and 65 characters",
  "description": "Meta description between 120 and 160 characters",
  "slug": "lowercase-kebab-case-slug",
  "tags": ["3 to 5 lowercase tags"],
  "keyFacts": ["verified concrete facts from source notes"],
  "sections": [{ "heading": "H2 heading", "bullets": ["concrete points"] }],
  "rating": ${template === "review" ? '{ "score": 4.4, "pros": ["...","..."], "cons": ["...","..."], "requirements": "baseline specs grounded in facts" }' : "null"}
}`,
  ].join("\n");

  return { system, prompt };
}

export function buildDraftPrompt(
  candidate: ResearchCandidate,
  template: PostTemplateType,
  brand: BrandConfig,
  outlineJson: string
): { system: string; prompt: string } {
  const system = [
    `You are a practical systems engineer writing for ${brand.siteName}.`,
    `Tone:\n- ${brand.tone.join("\n- ")}`,
    "Write strictly in Markdown body only (NO YAML frontmatter, NO H1 title — the page renders H1 separately).",
    "Target 1,250 to 1,650 words total across 7-8 H2 sections (aim for 150-220 words per section). Never write a brief summary or skip sections. Use H2/H3 headings, short 2-3 sentence paragraphs, concrete code/YAML blocks when applicable, and at least one Markdown table when comparing options or specs.",
    "Strictly forbid fabricating benchmarks, pricing, user counts, or undocumented features. If a fact is unavailable in the source notes, state what to verify in the official repo.",
    `NEVER copy sentences verbatim from the source notes; synthesize completely in your own words. NEVER use these clichés: ${brand.bannedCliches.join(", ")}.`,
  ].join("\n");

  const prompt = [
    `Template: ${template}`,
    `Guidance: ${TEMPLATE_GUIDELINES[template]}`,
    "",
    "Approved Outline JSON:",
    outlineJson,
    "",
    "Verified Source Facts:",
    candidate.sourceText.slice(0, 4500),
    "",
    "Write the full Markdown article body now.",
  ].join("\n");

  return { system, prompt };
}

export function buildHumanizerPrompt(
  draftMarkdown: string,
  brand: BrandConfig
): { system: string; prompt: string } {
  const system = [
    "You are a ruthless technical copy editor.",
    "Rewrite the article body so it reads like an experienced developer sharing practical notes:",
    "- Remove hype, filler openers, and throat-clearing transitions.",
    `- Eliminate every banned cliché: ${brand.bannedCliches.join(", ")}.`,
    "- Break any paragraph longer than 3 sentences.",
    "- Preserve all factual numbers, licenses, code snippets, Markdown tables, and headings accurately.",
    "- Do NOT summarize or shorten the article — preserve every section, table, and code snippet at full length (1,150 to 1,750 words).",
    "- Return ONLY the polished Markdown body (no commentary, no frontmatter, no H1).",
  ].join("\n");

  return { system, prompt: draftMarkdown };
}
