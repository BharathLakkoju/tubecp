# TubeCP + Gval (adaptive RAG + eval)

TubeCP owns YouTube research, transcripts, and the chat LLM. Gval owns hybrid retrieval (dense + BM25 + RRF) and IR metrics.

When `GVAL_HTTP_URL` is set, the loop is automatic:

1. Each indexed video is ingested into Gval (`tenant_id = kbId`).
2. After the KB is `ready`, TubeCP runs a self-retrieval eval (chunk text → search → recall).
3. Chat questions are profiled (quoted / conceptual / temporal / short-named) against corpus properties (timestamp coverage, type-token ratio, video count).
4. Policy picks `hybrid` | `dense` | `lexical` and `k`. Low self-eval recall widens `k` and forces hybrid.
5. If Gval is down, chat falls back to Upstash Vector.

## Local

Restart Gval so JSON HTTP is on (default `127.0.0.1:9091`):

```bash
cd D:\workFiles\gval
go run ./cmd/gval serve -backend memory -addr :9090
```

TubeCP `.env.local`:

```env
GVAL_HTTP_URL=http://127.0.0.1:9091
```

Keep `npm run dev` and `npm run inngest:dev`. Build a KB; ingest and eval happen in the build worker. Chat / MCP `chat_with_knowledge_base` then retrieve through Gval.

## Not in this pass

Learned gates from labeled gold JSONL, query expansion, and swapping Gval’s embedder to OpenRouter `text-embedding-3-small` (`GVAL_EMBEDDER=compat`). Those plug in without changing the TubeCP contract.
