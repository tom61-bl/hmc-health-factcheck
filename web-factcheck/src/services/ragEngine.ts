import { EXTENDED_FACTCHECK_CASES } from '../data/extendedKnowledgeBase';
import { GLOBAL_AUTHORITY_LIBRARY, PRESET_CASES } from '../data/rumorKnowledgeBase';
import type { AuthoritySource, PresetCase } from '../types/factcheck';

export const ALL_FACTCHECK_CASES: PresetCase[] = [
  ...PRESET_CASES,
  ...EXTENDED_FACTCHECK_CASES,
];

export interface RagRetrievalOutput {
  atomicSegments: string[];
  matchedCase: PresetCase | null;
  retrievedSources: AuthoritySource[];
  confidenceScore: number;
}

/**
 * Splits a user's health claim into 2-3 atomic segments for OpenFactVerification-style auditing.
 */
export function decomposeAtomicSegments(input: string): string[] {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];

  const parts = cleaned
    .split(/[，,。；;！!？?、\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);

  if (parts.length >= 2) {
    return parts.slice(0, 3);
  }
  return [cleaned];
}

/**
 * Retrieves the best-matching topic across the full 22-topic family health knowledge base.
 * Supports single high-specificity entity queries (e.g. "鸡精对身体有害", "微波炉致癌", "洗牙伤牙吗").
 */
export function retrieveEvidence(input: string): RagRetrievalOutput {
  const normalized = input.trim().toLowerCase();
  const atomicSegments = decomposeAtomicSegments(input);

  let bestCase: PresetCase | null = null;
  let bestScore = 0;

  for (const item of ALL_FACTCHECK_CASES) {
    if (normalized === item.query.toLowerCase()) {
      return {
        atomicSegments: item.result.atomicClaims.map((c) => c.text),
        matchedCase: item,
        retrievedSources: item.result.sources,
        confidenceScore: 1,
      };
    }

    let score = 0;
    for (const kw of item.keywords) {
      const k = kw.toLowerCase();
      if (normalized.includes(k)) {
        // Core 2+ char entity keyword immediately counts strongly
        score += k.length >= 3 ? 4 : k.length === 2 ? 3 : 1.5;
      }
    }

    if (normalized.includes(item.shortTitle.toLowerCase())) {
      score += 6;
    }

    // Fuzzy bigram overlap against shortTitle + query for phrasing variations
    const titleBigrams = item.shortTitle.match(/[\u4e00-\u9fa5]{2}/g) ?? [];
    for (const bg of titleBigrams) {
      if (normalized.includes(bg)) {
        score += 1.2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestCase = item;
    }
  }

  // Threshold 2.5 ensures single core entity matches like "鸡精对身体有害" (score >= 3) always hit!
  if (bestCase && bestScore >= 2.5) {
    return {
      atomicSegments: bestCase.result.atomicClaims.map((c) => c.text),
      matchedCase: bestCase,
      retrievedSources: bestCase.result.sources,
      confidenceScore: Math.min(0.98, 0.72 + bestScore * 0.04),
    };
  }

  // Fallback retrieval from all authority sources
  const allSources: AuthoritySource[] = [
    ...GLOBAL_AUTHORITY_LIBRARY,
    ...EXTENDED_FACTCHECK_CASES.flatMap((c) => c.result.sources),
  ];

  const scoredSources = allSources
    .map((src) => {
      const text = `${src.title} ${src.snippet} ${src.organization}`.toLowerCase();
      let hits = 0;
      for (const seg of atomicSegments) {
        const tokens = seg.match(/[\u4e00-\u9fa5]{2,}/g) ?? [];
        for (const token of tokens) {
          if (text.includes(token.toLowerCase())) {
            hits += 1;
          }
        }
      }
      return { src, hits };
    })
    .filter((item) => item.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 2)
    .map((item) => item.src);

  return {
    atomicSegments,
    matchedCase: null,
    retrievedSources: scoredSources,
    confidenceScore: scoredSources.length > 0 ? 0.42 : 0.15,
  };
}
