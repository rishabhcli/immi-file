# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ImmiFile Agent — AI-powered immigration document filing assistant built for the Browser Use Hackathon at YC. Two-service architecture: Next.js frontend + Python FastAPI agent service. See also `AGENTS.md` (repo guidelines) and `GEMINI.md` (architecture context).

## Commands

### Frontend (from `frontend/`)
```bash
npm run dev          # Dev server (port 3000)
npm run build        # Production build
npm run lint         # ESLint
npx convex dev --once --configure=new  # First-time Convex setup
```

### Agent Service (from `agent/`)
```bash
source venv/bin/activate
pip install -r requirements.txt
python main.py       # FastAPI on port 8000 with hot reload
```

Both services must run simultaneously. Frontend proxies `/api/agent/*` routes to the Python service. Both services use a single `.env.local` at the project root for configuration.

## Architecture

**Frontend** (Next.js 16 + Convex): `page.tsx` renders `UserOnboarding` (with legal acknowledgment checkbox) or `Dashboard` based on localStorage. Dashboard has 4 view modes (filings, documents, chat, browser replay) plus HITL panels (MFA pause/resume, review approve/reject, signature status). API routes in `src/app/api/agent/` proxy to the Python service — all use Next.js 16 async params pattern (`params: Promise<{filingId: string}>`). Convex schema in `frontend/convex/schema.ts` defines 6 tables (users, filings, agentSessions, documents, activityLog, emailNotifications) with 11 filing statuses. Convex types are excluded from TS compilation (`tsconfig.json` excludes `convex/`) until `npx convex dev` generates them.

**Agent Service** (FastAPI): `main.py` is the entry point with SSL certificate handling for Cisco Secure Access proxy. `FilingAgent` in `filing_agent.py` is the central class that orchestrates all 11 sponsor services. The filing flow is:
1. `MemoryService` (Supermemory) loads user profile + cross-filing field data via `get_all_form_data()`
2. `DocumentStore` (MongoDB) queries knowledge base + retrieves navigation patterns
3. `EmailService` (AgentMail) sends confirmation (with UPL disclaimer footer)
4. `FilingOrchestrator` (Dedalus Labs) runs `DedalusRunner.run()` with Supermemory-backed tools (`lookup_user_field`, `store_user_field`) + policy-based multi-model routing
5. Load navigation patterns + field data from previous filings
6. Build memory-backed tools for Dedalus runner
7. Run Dedalus orchestration with policy routing
8. `pii_utils.build_sensitive_data()` extracts PII from Supermemory facts for Browser Use domain-scoped JIT replacement
9. `Agent` (Browser Use) executes with `sensitive_data`, `should_stop` callback (review gate), and step callbacks (MFA detection). Supports cloud execution via `USE_BROWSER_CLOUD` flag.
10. `EvaluationService` (HUD) scores form-filling accuracy against Supermemory expected values
11. Review gate — agent pauses for user approval before submission, then submits or retries
- `SandboxService` (Daytona) optionally wraps browser execution in a sandbox when `USE_SANDBOX=true`
- Progress stored in Supermemory, navigation patterns stored in MongoDB
- Laminar auto-instruments everything via `Laminar.initialize()` in `main.py`
- `TTSService` (MiniMax) provides voice narration of status updates

**Key design**: Supermemory is the memory backbone — stores user profiles, form field values (cross-filing reuse), filing progress, and branch decisions. PII is redacted from LLM prompts via `redact_pii_from_context()` and injected at the DOM level via Browser Use `sensitive_data`. All emails include a UPL disclaimer. The agent pauses before submission pages (review gate) and on MFA/CAPTCHA detection.

## Sponsor Integrations (11)

| Sponsor | Module | Integration |
|---------|--------|-------------|
| Browser Use | `filing_agent.py` | `sensitive_data`, `pause()`/`resume()`, `should_stop`, step callbacks, cloud mode |
| Supermemory | `memory_service.py` | Profile, form field storage, cross-filing reuse, progress tracking |
| Dedalus Labs | `orchestrator.py` | `DedalusRunner` with Supermemory tools, policy routing, multi-model |
| AgentMail | `email_service.py` | Confirmations, status updates, signature requests, UPL disclaimers |
| MongoDB | `document_store.py` | Knowledge base, document storage, navigation patterns |
| Laminar | `main.py` | Auto-instrumentation, browser session replay |
| Convex | `frontend/convex/` | Real-time backend, filing states, reactive queries |
| HUD | `evaluation.py` | Form-filling accuracy benchmarks |
| Daytona | `sandbox.py` | Sandboxed browser execution for safe testing |
| MiniMax | `tts_service.py` | Text-to-speech voice narration for status updates |
| OpenAI | via Dedalus | GPT-4o reasoning, GPT-4o-mini for lookups |

All configured via env vars in root `.env.local` (single file for both services). `agent/config.py` loads from `Path(__file__).resolve().parent.parent / ".env.local"`. The agent uses OpenAI GPT-4o (not Anthropic) as the LLM. Dedalus routes between `openai/gpt-4o` and `openai/gpt-4o-mini` depending on step complexity. Laminar key accepts either `LMNR_PROJECT_API_KEY` or `LAMINAR_API_KEY`. HUD and Daytona use plain `httpx` REST calls (no official Python SDKs). `dedalus_labs` is imported but not in `requirements.txt` — installed separately. `BROWSER_USE_API_KEY` + `USE_BROWSER_CLOUD` enable cloud-based browser execution.

## Filing Types

6 types defined in `agent/config.py` as `FORM_CONFIGS` dict: H-1B (I-129), H-4 (I-539), I-130, I-485, I-765, I-131. Each entry now has enhanced metadata: `form_number`, `uscis_url`, `steps`, `required_docs`, `human_description`, `who_should_file`, `required_docs_detailed` (array with `id`/`name`/`description`/`required`), `estimated_costs` (fee breakdown), `timeline` (processing times), `common_mistakes`, and `form_sections` (structure with descriptions). The orchestrator in `orchestrator.py` adds conditional branches per type (e.g., H-1B cap-exempt check, H-4 EAD eligibility). Adding a new filing type means adding an entry to `FORM_CONFIGS` and optionally adding branches in `_get_conditional_branches()`.

## Agent Endpoints

Core: `POST /api/register`, `POST /api/chat`, `POST /api/start-filing`, `GET /api/health`

Filing info: `GET /api/filing-config/{filing_type}`, `GET /api/filing-guide/{filing_type}`, `GET /api/filing-readiness/{filing_type}`, `GET /api/filing-state/{filing_id}`, `GET /api/filing-progress/{filing_id}`, `GET /api/filing-review/{filing_id}`, `GET /api/filing-logs/{filing_id}`, `GET /api/filing-status/{filing_id}`

HITL: `POST /api/approve/{filing_id}`, `POST /api/reject/{filing_id}`, `POST /api/pause/{filing_id}`, `POST /api/resume/{filing_id}`, `POST /api/cancel/{filing_id}`, `GET /api/signature-status/{filing_id}`, `GET /api/filing-replay/{filing_id}`

Documents & scheduling: `POST /api/upload-document`, `GET /api/schedule/suggest`, `GET /api/schedule/match-representative`

Auxiliary: `POST /api/store-memory`, `GET /api/user-profile/{user_email}`, `GET /api/knowledge/search`, `POST /api/tts`

## Conventions

- Frontend state uses demo data in `Dashboard.tsx` — production would use Convex reactive queries
- No Anthropic dependency anywhere; all LLM calls go through OpenAI
- Commits must not include `Co-Authored-By: Claude` lines
- All outgoing emails include `_LEGAL_FOOTER` UPL disclaimer (defined in `email_service.py`)
- PII is never sent to the LLM in plaintext — use `pii_utils` for redaction
- `ALLOWED_DOMAINS` in `config.py` restricts Browser Use PII injection to USCIS/login.gov domains
- Convex backend modules: `users.ts`, `filings.ts`, `agentSessions.ts`, `activityLog.ts`
- Single `.env.local` at project root for all env vars (not separate `agent/.env`)
- `main.py` includes SSL certificate fix (`combined_ca.pem`) for Cisco Secure Access proxy environments
- Frontend API routes (22 directories under `src/app/api/agent/`) all proxy to the Python agent service
- Filing statuses (11): draft, in_progress, paused_mfa, paused_user, pending_review, pending_signature, approved, rejected, review, submitted, error
