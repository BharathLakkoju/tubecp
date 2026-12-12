import { gvalHttpUrl, hasGval } from "./config";
import type { RetrievalMode } from "./policy";

export type GvalDocument = {
  doc_id: string;
  tenant_id: string;
  text: string;
  filename: string;
};

export type GvalHit = {
  chunk_id: string;
  doc_id: string;
  text: string;
  start_offset: number;
  end_offset: number;
  heading_path?: string[];
  score: number;
};

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const base = gvalHttpUrl();
  if (!base) throw new Error("GVAL_HTTP_URL is not set");
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`gval ${path} ${res.status}: ${text.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

export async function gvalIngest(documents: GvalDocument[]): Promise<number> {
  if (!hasGval() || documents.length === 0) return 0;
  const res = await postJson<{ chunks_written: number }>("/v1/ingest", { documents });
  return res.chunks_written;
}

export async function gvalSearch(input: {
  tenantId: string;
  query: string;
  k: number;
  mode: RetrievalMode;
}): Promise<{ hits: GvalHit[]; tookMs: number }> {
  const res = await postJson<{ hits: GvalHit[]; took_ms: number }>("/v1/search", {
    tenant_id: input.tenantId,
    query: input.query,
    k: input.k,
    mode: input.mode,
  });
  return { hits: res.hits ?? [], tookMs: res.took_ms ?? 0 };
}
