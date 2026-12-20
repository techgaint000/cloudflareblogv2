export type SourceKind = "github" | "hackernews" | "huggingface";

export type PostTemplateType =
  | "review"
  | "comparison"
  | "alternatives"
  | "guide";

export interface ResearchCandidate {
  id: string;
  source: SourceKind;
  name: string;
  title: string;
  canonicalUrl: string;
  summary: string;
  tags: string[];
  publishedAt: string;
  popularityScore: number; // raw stars, HN points, or HF likes
  velocityScore?: number; // normalized 0..100
  metadata: {
    stars?: number;
    forks?: number;
    language?: string | null;
    license?: string | null;
    latestRelease?: string | null;
    hnPoints?: number;
    hnComments?: number;
    hfDownloads?: number;
    hfLikes?: number;
    hfPipelineTag?: string | null;
  };
  sourceText: string; // README excerpt / HN context / model card excerpt for grounding + plagiarism gate
  sourceUrls: string[];
}

export interface ScoredCandidate extends ResearchCandidate {
  totalScore: number;
  scoreBreakdown: {
    freshness: number;
    velocity: number;
    commercialFit: number;
  };
}
