# OPAI: KARNA + Academics AI Upgrade

> **Note:** AI provider configuration is superseded by `KARNA_RAG_DEPLOYMENT.md`. Where the two files disagree, follow that one.

## Contents
- [What changed](#what-changed)
- [Quick start (local)](#quick-start-local)
- [Environment variables](#environment-variables)
- [Deploy on Render](#deploy-on-render)
- [Pre-deploy checklist](#pre-deploy-checklist)
- [Known limitations](#known-limitations)

## What changed

### KARNA
- Authenticated FastAPI conversation routes with POST/SSE streaming.
- Completed user/assistant pairs are saved to the existing conversation/message tables. Failed or interrupted responses are **not** saved as successful answers.
- Chat history loads from the backend (no more mirror copy in `user_data`).
- Links are restricted to known internal app paths.

### Academics
- Syllabus canvas, unit cards, zoom/pan and setup flow are unchanged.
- PDF/text extraction stays in the browser. AI parsing uses the first 14,000 characters, with local parsing as fallback.
- Select a unit and press **Generate AI study pack** for a summary, practice questions and answer points.
- Follow-up questions go through the Academics chat after setup.
- Generated packs and workspace state sync through the existing per-account `/data` sync. Exports include generated packs when available; other units use local outlines.

### Shared
- Staggered entrance, hover, focus, thinking and streaming animations, with reduced-motion CSS. No new frontend dependencies.
- AI keys stay on the server. Supabase auth and PostgreSQL RLS are unchanged.
- AI routes use per-user rate limits and validated input.
- Cache sync rejects unowned legacy caches and stops on account change.
- **No new DB tables or migrations.** Do not recreate a live database.

## Quick start (local)

**Backend** (PowerShell, from the project root):
```powershell
cd opai-backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
Copy-Item .env.example .env      # then fill it in (see below)
python -m uvicorn app.main:app --reload --port 8000
```

**Frontend** (second terminal):
```powershell
cd opai-react
npm ci
Copy-Item .env.example .env      # set Supabase URL, publishable key, VITE_API_URL
npm run dev
```

macOS/Linux: use `python3 -m venv .venv && source .venv/bin/activate` and `cp .env.example .env`.

> Never commit `.env` files. Make sure `.gitignore` contains `.env` and `.venv/`.

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `GROQ_API_KEY` and/or `GEMINI_API_KEY` | Backend | At least one AI key is required. Groq is tried first. |
| `GROQ_MODEL` | Backend | Default `llama-3.3-70b-versatile`. Override to match your account. |
| `GEMINI_MODEL` | Backend | Default `gemini-2.5-flash`. Override to match your account. |
| `AI_PER_MINUTE` / `AI_PER_DAY` | Backend | Defaults `12` / `300`. Process-local rolling limits. |
| Supabase, database, R2, Gmail, frontend origin | Backend | Keep your existing values (see `.env.example`). |
| Supabase URL + publishable key | Frontend | See `opai-react/.env.example`. |
| `VITE_API_URL` | Frontend | Your backend HTTPS origin. |

Provider availability and model IDs were not verified live. Fallback to the second provider happens only before the first visible output.

## Deploy on Render

**Backend: Web Service (not a Static Site)**

| Setting | Value |
|---|---|
| Root directory | `opai-backend` |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health check | `/health` |

Keep all existing database, Supabase, frontend-origin, R2 and Gmail variables, and add your AI key(s).

**Frontend: Static Site**

| Setting | Value |
|---|---|
| Root directory | `opai-react` |
| Build command | `npm ci && npm run build` |
| Publish directory | `dist` |
| Node version | 22 (or compatible) |

Existing Supabase migrations are required in production.

## Pre-deploy checklist

Run these before deploying. The upgrade was only partly tested (see limitations).

**Automated**
```powershell
cd opai-backend
python -m pytest -q          # expected: 28 passed, 1 skipped
cd ..\opai-react
npm ci
npm run build
```

**Manual**
- [ ] Sign in as account A, ask KARNA a question, reload, and confirm the conversation persists.
- [ ] In Academics, load a sample syllabus, finish setup, generate a study pack, ask a follow-up.
- [ ] Sign out and sign in as account B. A's conversations and study workspace must not appear.
- [ ] Repeat in a second browser/tab against real Supabase PostgreSQL policies.
- [ ] Check light, dark and mobile layouts, and reduced motion.
- [ ] Test provider errors and the **Stop** button.

## Known limitations

- **Tests:** 1 test is skipped (real PostgreSQL RLS; SQLite used locally). AI calls are mocked. No real API keys, hosted services or deployment were tested.
- **Frontend:** JSX/JS files parsed with TypeScript's parser only. A full `npm ci`, build and browser test were not run.
- **Cloud sync** is best-effort. Verify multi-tab, account switching and remote saving on the real service.
- **Old chats:** Browser-only KARNA chats are not imported into the server tables. Unowned legacy local caches are cleared at sign-in.
- **Stop** aborts the browser request only. If the server already saved a reply, reopen the chat to see it.
- **Rate limits and locks** are process-local. Multiple workers/instances need a shared limiter. This is not production security certification.
- **Syllabus extraction** supports text-based PDFs and text files, not scanned images (no OCR).
- **Privacy/accuracy:** Syllabus excerpts, recent chat context and generated requests are sent to the configured AI provider. AI output may contain errors, so check it against the real syllabus.
