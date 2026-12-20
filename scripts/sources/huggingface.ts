import { z } from "zod";
import { fetchJson } from "../lib/http.js";
import type { ResearchCandidate } from "./types.js";

const HFModelSchema = z.object({
  id: z.string(),
  likes: z.number().default(0),
  downloads: z.number().default(0),
  pipeline_tag: z.string().nullable().optional(),
  tags: z.array(z.string()).default([]),
  lastModified: z.string().optional(),
  createdAt: z.string().optional(),
});

const HFModelsListSchema = z.array(HFModelSchema);

export function parseHuggingFacePayload(
  payload: unknown
): z.infer<typeof HFModelSchema>[] {
  return HFModelsListSchema.parse(payload);
}

function extractLicense(tags: string[]): string | null {
  const match = tags.find(t => t.toLowerCase().startsWith("license:"));
  return match ? match.slice("license:".length) : null;
}

export async function fetchTrendingHuggingFaceModels(
  maxResults = 8
): Promise<ResearchCandidate[]> {
  const url = `https://huggingface.co/api/models?sort=likes7d&direction=-1&limit=${Math.min(20, maxResults)}`;
  const payload = await fetchJson<unknown>(url);
  const models = parseHuggingFacePayload(payload).slice(0, maxResults);

  return models.map(model => {
    const modelUrl = `https://huggingface.co/${model.id}`;
    const license = extractLicense(model.tags);
    const shortName = model.id.split("/").pop() ?? model.id;

    return {
      id: `hf:${model.id}`,
      source: "huggingface",
      name: shortName,
      title: `${model.id} Open-Weights Model`,
      canonicalUrl: modelUrl,
      summary: `Trending Hugging Face ${model.pipeline_tag ?? "open-weights"} model with ${model.likes} likes and ${model.downloads.toLocaleString()} downloads.`,
      tags: Array.from(
        new Set(
          [
            "local-llm",
            "open-weights",
            "huggingface",
            model.pipeline_tag?.toLowerCase(),
          ].filter((t): t is string => Boolean(t && t.length <= 24))
        )
      ).slice(0, 5),
      publishedAt:
        model.lastModified ?? model.createdAt ?? new Date().toISOString(),
      popularityScore: model.likes,
      metadata: {
        license,
        hfDownloads: model.downloads,
        hfLikes: model.likes,
        hfPipelineTag: model.pipeline_tag ?? null,
      },
      sourceText: [
        `Hugging Face Model: ${model.id}`,
        `Pipeline: ${model.pipeline_tag ?? "unspecified"}`,
        `License: ${license ?? "Check model card"}`,
        `Likes: ${model.likes}, Downloads: ${model.downloads}`,
        `Tags: ${model.tags.slice(0, 12).join(", ")}`,
      ].join("\n"),
      sourceUrls: [modelUrl],
    };
  });
}
