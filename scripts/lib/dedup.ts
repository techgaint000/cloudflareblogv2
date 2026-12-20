import type { AffiliateProvider, PostIndexEntry } from "./config.js";
import type { ResearchCandidate, ScoredCandidate } from "../sources/types.js";

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "how",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "that",
  "the",
  "to",
  "with",
  "your",
]);

export function normalizeCanonicalUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.trim());
    u.hash = "";
    u.search = "";
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const path = u.pathname.replace(/\/+$/, "").toLowerCase();
    return `https://${host}${path}`;
  } catch {
    return rawUrl.trim().replace(/\/+$/, "").toLowerCase();
  }
}

export function tokenizeTitle(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length > 1 && !STOP_WORDS.has(w));
  return new Set(words);
}

export function jaccardSimilarity(a: string, b: string): number {
  const setA = tokenizeTitle(a);
  const setB = tokenizeTitle(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function isDuplicateCandidate(
  candidate: ResearchCandidate,
  index: PostIndexEntry[],
  jaccardThreshold = 0.65
): boolean {
  const candidateUrl = normalizeCanonicalUrl(candidate.canonicalUrl);
  return index.some(entry => {
    if (normalizeCanonicalUrl(entry.canonicalSource) === candidateUrl) {
      return true;
    }
    return jaccardSimilarity(candidate.title, entry.title) > jaccardThreshold;
  });
}

function computeFreshnessScore(publishedAt: string, nowMs: number): number {
  const ageHours = Math.max(
    0,
    (nowMs - Date.parse(publishedAt)) / (1000 * 60 * 60)
  );
  if (Number.isNaN(ageHours)) return 20;
  if (ageHours <= 24) return 100;
  if (ageHours <= 72) return 85;
  if (ageHours <= 168) return 65;
  if (ageHours <= 720) return 40;
  return 20;
}

function computeVelocityScore(candidate: ResearchCandidate): number {
  const pop = Math.max(0, candidate.popularityScore);
  // Log scale keeps massive repos and fresh Show HN posts comparable.
  const scaled = Math.log10(pop + 1) * 28;
  return Math.min(100, Math.round(scaled));
}

function computeCommercialFitScore(
  candidate: ResearchCandidate,
  affiliates: AffiliateProvider[]
): number {
  const candidateTags = new Set(candidate.tags.map(t => t.toLowerCase()));
  const text = `${candidate.title} ${candidate.summary}`.toLowerCase();
  let hits = 0;
  for (const provider of affiliates) {
    if (
      provider.tags.some(
        tag =>
          candidateTags.has(tag.toLowerCase()) ||
          text.includes(tag.toLowerCase())
      )
    ) {
      hits++;
    }
  }
  return Math.min(100, hits * 25);
}

export function filterAndScoreCandidates(
  candidates: ResearchCandidate[],
  index: PostIndexEntry[],
  affiliates: AffiliateProvider[],
  nowMs = Date.now()
): ScoredCandidate[] {
  const seenUrls = new Set<string>();
  const unique: ResearchCandidate[] = [];

  for (const candidate of candidates) {
    const normUrl = normalizeCanonicalUrl(candidate.canonicalUrl);
    if (seenUrls.has(normUrl)) continue;
    if (isDuplicateCandidate(candidate, index)) continue;
    seenUrls.add(normUrl);
    unique.push(candidate);
  }

  return unique
    .map(candidate => {
      const freshness = computeFreshnessScore(candidate.publishedAt, nowMs);
      const velocity = computeVelocityScore(candidate);
      const commercialFit = computeCommercialFitScore(candidate, affiliates);
      const totalScore = Math.round(
        freshness * 0.35 + velocity * 0.4 + commercialFit * 0.25
      );
      return {
        ...candidate,
        totalScore,
        scoreBreakdown: { freshness, velocity, commercialFit },
      };
    })
    .sort((a, b) => b.totalScore - a.totalScore);
}
