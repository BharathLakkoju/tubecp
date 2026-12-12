import { getChunkContentsByIds, type ChunkContent } from "@/lib/store";
import type { KnowledgeBaseRecord } from "@/lib/types";
import { gvalSearch } from "./client";
import { policyFor } from "./sync";

export function timestampFromHeading(path?: string[]): number | undefined {
  const heading = path?.[0] ?? "";
  const match = heading.match(/^t=([0-9.]+)$/);
  if (!match) return undefined;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : undefined;
}

export async function retrieveFromGval(
  kb: KnowledgeBaseRecord,
  question: string,
  topK: number
): Promise<{
  hits: { chunk: ChunkContent; score: number }[];
  searchMs: number;
  k: number;
  mode: string;
  reason: string;
}> {
  const chunks = kb.chunkIds.length > 0 ? await getChunkContentsByIds(kb.chunkIds) : [];
  const policy = policyFor(kb, chunks, question);
  const k = Math.max(topK, policy.k);
  const started = Date.now();
  const result = await gvalSearch({
    tenantId: kb.kbId,
    query: question,
    k,
    mode: policy.mode,
  });
  const byId = new Map(chunks.map((chunk) => [chunk.id, chunk]));
  const hits = result.hits
    .map((hit) => {
      const stored = byId.get(hit.doc_id);
      const videoId = stored?.videoId ?? hit.doc_id.split(":")[0];
      const text = stored?.text ?? hit.text.replace(/^# t=[0-9.]+\n\n/, "");
      if (!videoId || !text) return null;
      const chunk: ChunkContent = {
        id: stored?.id ?? hit.doc_id,
        videoId,
        title: stored?.title ?? videoId,
        channel: stored?.channel ?? "",
        timestamp: stored?.timestamp ?? timestampFromHeading(hit.heading_path) ?? 0,
        text,
      };
      return { chunk, score: hit.score };
    })
    .filter((entry): entry is { chunk: ChunkContent; score: number } => entry !== null);

  return {
    hits,
    searchMs: Date.now() - started,
    k,
    mode: policy.mode,
    reason: policy.reason,
  };
}
