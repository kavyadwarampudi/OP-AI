# KARNA Knowledge Engine — deployment

This upgrade preserves the existing OPAI interface, authenticated FastAPI routes, Supabase account isolation and Academics integration. All AI generation now uses Groq only, including Academics. No Gemini key is read.

## Deploy in this order

1. Back up the database. Open the existing Supabase project → SQL Editor → run the entire `opai-backend/supabase/migrations/0003_karna_knowledge.sql`. It adds a private knowledge table, RLS, and a source metadata column to messages. No data reset. Existing migrations 0001/0002 must already be applied. SQLite developer databases are upgraded on startup.
2. Push the project source (do not commit `.env` files). Render backend build: `pip install -r requirements.txt`; start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Health path `/health`.
3. Render environment: keep `DATABASE_URL`, `SUPABASE_URL`, `FRONTEND_URL=https://opai-final.vercel.app`, `APP_ENV=production` and other existing storage/Gmail variables. Set `GROQ_API_KEY`, `GROQ_MODEL` to a model available in your Groq account (default `openai/gpt-oss-120b`, not live verified). Existing Render deployments should explicitly update GROQ_MODEL and redeploy. A stale llama-3.3-70b-versatile setting will retry on the new model only if Groq reports it missing or decommissioned. Remove Gemini variables. Set `KARNA_SEMANTIC=false` for the lightweight deployment.
4. Resolve any existing 401 before testing. Backend logs now show the JWT exception class, without exposing tokens. A missing token or wrong Supabase issuer/signature is not fixed by changing AI providers. Check that Render and Vercel use the same Supabase project; legacy HS256 also requires `SUPABASE_JWT_SECRET`. Never disable JWT checks. Sign out and sign back in after correcting config. `OPTIONS` should be 200 and signed-in `/karna/conversations` and `/karna/knowledge` should return 200.
5. Vercel: build with `npm ci && npm run build` from `opai-react`. Ensure existing `VITE_API_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_KEY` are configured. Deploy.
6. Open KARNA → Knowledge library → upload a PDF or paste a note → ask a fact from the note → expand the retrieved source card. Refresh and reopen the chat to check citations persist. Switch to another account to confirm no source or history is exposed.

## Retrieval architecture

Upload → extract readable text (PDF pages, DOCX paragraphs or UTF-8 files) → overlapping passages → persistent account-scoped Supabase index → BM25 relevance scoring → up to six passages (max three from any one source) → Groq with explicit grounding instructions → streamed reply → stored chat and source snapshots. The Documents toggle disables new document retrieval; Past chats is opt-in, searches at most 150 previous user messages. Same-chat history is always included (last 20 messages). Query uses current question and recent same-chat user turns. Source cards are retrieved evidence, not independently verified claims. No live web browsing, OCR, actions, or arbitrary URL ingestion.

### Optional dense semantic retrieval

On a larger deployment, change the backend build command to `pip install -r requirements-semantic.txt`, set `KARNA_SEMANTIC=true`, and allow the local BGE-small English embedding model download/cache. New sources receive embeddings; retrieval combines BM25 and cosine similarity. Re-upload existing sources after deleting them to embed them. Optional semantic mode gracefully falls back to keyword retrieval if unavailable. It is not tested with actual model weights here. On a 512 MB Render instance keep semantic off unless memory usage is measured. No embedding API key is required. No Gemini or paid embedding provider.

### Limits and privacy

5 MB per uploaded file, 100 pages per PDF, 150,000 extracted characters per document, 30 sources per account. Original binaries are not retained by KARNA; extracted passages and citations are stored in the database. Relevant excerpts and recent chat history are sent to Groq for inference. Scanned PDFs require OCR elsewhere. Source removal stops future retrieval, but previous replies and excerpt snapshots remain until their chat is deleted. Account deletion removes knowledge rows as well. All reads/writes are authenticated, scoped by verified user id and protected with PostgreSQL RLS. Prompt injection is mitigated by treating evidence as untrusted, not guaranteed to be eliminated. Rate limits are process-local and not suitable for multiple workers without shared storage. The corpus scan is intended for small personal libraries, not large enterprise indexes. Current chat history can retain earlier document facts even with retrieval turned off.

## Tests

`cd opai-backend && pip install -r requirements-dev.txt && pytest -q`

32 tests passed locally with SQLite and mocked LLM generation; 1 PostgreSQL-only test skipped. Document, memory, citations, deletion and tenant isolation tests included. JSX parser check passed. Full Vite build unavailable because npm dependencies were missing in this environment. Live Groq, Supabase/PostgreSQL migration, dense embedding model and browser UI still require deployment verification. No production account settings were changed.
