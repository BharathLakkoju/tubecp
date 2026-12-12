import type { KnowledgeBaseRecord, TranscriptChunk } from "@/lib/types";

export type ContentKind = "youtube_transcript" | "prose";

export type ContentProfile = {
  kind: ContentKind;
  chunkCount: number;
  videoCount: number;
  avgChars: number;
  timestampCoverage: number;
  typeTokenRatio: number;
  substantialShare: number;
};

export type QueryProfile = {
  tokenCount: number;
  quoted: boolean;
  conceptual: boolean;
  temporal: boolean;
  namedLike: boolean;
};

const CONCEPTUAL =
  /\b(why|how|compare|difference|vs|versus|explain|trade-?off|impact|should)\b/i;
const TEMPORAL = /\b(when|timestamp|at \d|minute|seconds?|starts?|begins?)\b/i;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);
}

export function profileContent(
  kb: KnowledgeBaseRecord,
  chunks: Pick<TranscriptChunk, "text" | "timestamp" | "videoId">[]
): ContentProfile {
  const chunkCount = chunks.length;
  const videoCount = new Set(chunks.map((chunk) => chunk.videoId)).size || kb.videoIds.length;
  const avgChars =
    chunkCount === 0
      ? 0
      : chunks.reduce((sum, chunk) => sum + chunk.text.length, 0) / chunkCount;
  const withTime = chunks.filter((chunk) => chunk.timestamp > 0).length;
  const tokens = chunks.flatMap((chunk) => tokenize(chunk.text));
  const unique = new Set(tokens);
  const substantial =
    kb.rankedVideos?.filter((video) => video.discussionLevel === "substantial").length ?? 0;
  const ranked = kb.rankedVideos?.length ?? 0;

  return {
    kind: withTime > 0 || kb.rankedVideos?.length ? "youtube_transcript" : "prose",
    chunkCount,
    videoCount,
    avgChars,
    timestampCoverage: chunkCount === 0 ? 0 : withTime / chunkCount,
    typeTokenRatio: tokens.length === 0 ? 0 : unique.size / tokens.length,
    substantialShare: ranked === 0 ? 0 : substantial / ranked,
  };
}

export function profileQuery(question: string): QueryProfile {
  const tokens = tokenize(question);
  const quoted = /["“”']/.test(question);
  const namedLike = tokens.length <= 5 && tokens.some((token) => /[A-Z]/.test(question));
  return {
    tokenCount: tokens.length,
    quoted,
    conceptual: CONCEPTUAL.test(question),
    temporal: TEMPORAL.test(question),
    namedLike: namedLike || (tokens.length > 0 && tokens.length <= 3),
  };
}
