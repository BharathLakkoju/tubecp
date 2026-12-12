import type { ContentProfile, QueryProfile } from "./profile";

export type RetrievalMode = "hybrid" | "dense" | "lexical";

export type RetrievalPolicy = {
  mode: RetrievalMode;
  k: number;
  reason: string;
};

const DEFAULT_K = 8;

export function decidePolicy(
  content: ContentProfile,
  query: QueryProfile,
  evalRecall?: number
): RetrievalPolicy {
  let mode: RetrievalMode = "hybrid";
  let k = DEFAULT_K;
  const reasons: string[] = [];

  if (query.quoted || (query.temporal && content.timestampCoverage > 0.3)) {
    mode = "lexical";
    k = Math.max(k, 12);
    reasons.push(query.quoted ? "quoted-span" : "temporal-on-transcript");
  } else if (query.conceptual) {
    mode = content.typeTokenRatio < 0.45 ? "dense" : "hybrid";
    reasons.push("conceptual-query");
  } else if (query.namedLike && content.typeTokenRatio > 0.5) {
    mode = "lexical";
    reasons.push("short-named-query");
  } else {
    reasons.push("default-hybrid");
  }

  if (content.videoCount > 15) {
    k = Math.max(k, 10);
    reasons.push("wide-corpus");
  }

  if (evalRecall !== undefined && evalRecall < 0.5) {
    mode = "hybrid";
    k = Math.max(k, 16);
    reasons.push(`low-self-recall:${evalRecall.toFixed(2)}`);
  }

  return { mode, k, reason: reasons.join(",") };
}
