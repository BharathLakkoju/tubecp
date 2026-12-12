import { getChunkContentsByIds, getKnowledgeBase } from "@/lib/store";
import type { KnowledgeBaseRecord, TranscriptChunk } from "@/lib/types";
import { gvalIngest, gvalSearch } from "./client";
import { hasGval } from "./config";
import { decidePolicy } from "./policy";
import { profileContent, profileQuery } from "./profile";

export const GVAL_META_PREFIX = "vid=";

export function gvalFilename(chunk: Pick<TranscriptChunk, "videoId" | "timestamp" | "title">): string {
  return `${GVAL_META_PREFIX}${chunk.videoId};t=${chunk.timestamp};title=${chunk.title}`;
}

export function parseGvalFilename(filename: string | undefined): {
  videoId?: string;
  timestamp?: number;
  title?: string;
} {
  if (!filename) return {};
  const videoId = filename.match(/vid=([^;]+)/)?.[1];
  const timestamp = Number(filename.match(/;t=([^;]+)/)?.[1]);
  const title = filename.match(/;title=(.*)$/)?.[1];
  return {
    videoId,
    timestamp: Number.isFinite(timestamp) ? timestamp : undefined,
    title,
  };
}

const recallByKb = new Map<string, number>();

export function lastSelfRecall(kbId: string): number | undefined {
  return recallByKb.get(kbId);
}

export async function ingestChunksToGval(
  kbId: string,
  chunks: Pick<TranscriptChunk, "id" | "videoId" | "timestamp" | "title" | "text">[]
): Promise<number> {
  if (!hasGval() || chunks.length === 0) return 0;
  return gvalIngest(
    chunks.map((chunk) => ({
      doc_id: chunk.id,
      tenant_id: kbId,
      text: `# t=${chunk.timestamp}

${chunk.text}`,
      filename: gvalFilename(chunk),
    }))
  );
}

export async function evaluateKnowledgeBase(kbId: string): Promise<number | undefined> {
  if (!hasGval()) return undefined;
  const kb = await getKnowledgeBase(kbId);
  if (!kb?.chunkIds.length) return undefined;
  const chunks = await getChunkContentsByIds(kb.chunkIds);
  if (chunks.length === 0) return undefined;

  const sample = chunks.slice(0, Math.min(8, chunks.length));
  let hits = 0;
  for (const chunk of sample) {
    const query = chunk.text.split(/\s+/).slice(0, 12).join(" ");
    if (!query.trim()) continue;
    const result = await gvalSearch({
      tenantId: kbId,
      query,
      k: 5,
      mode: "hybrid",
    });
    const found = result.hits.some(
      (hit) =>
        hit.doc_id === chunk.id ||
        hit.doc_id.startsWith(`${chunk.videoId}:`) ||
        parseGvalFilename(hit.heading_path?.[0]).videoId === chunk.videoId ||
        hit.text.includes(chunk.text.slice(0, 40))
    );
    if (found) hits += 1;
  }
  const recall = hits / sample.length;
  recallByKb.set(kbId, recall);
  console.info(
    JSON.stringify({ event: "gval_self_eval", kbId, recall, samples: sample.length })
  );
  return recall;
}

export function policyFor(
  kb: KnowledgeBaseRecord,
  chunks: Pick<TranscriptChunk, "text" | "timestamp" | "videoId">[],
  question: string
) {
  return decidePolicy(profileContent(kb, chunks), profileQuery(question), lastSelfRecall(kb.kbId));
}
