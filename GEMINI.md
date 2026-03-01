# GEMINI.md - ImmiFile Agent Instructional Context

This file provides foundational mandates and architectural guidance for working with the ImmiFile Agent project.

## Project Overview
**ImmiFile Agent** is an AI-powered immigration document filing assistant built for the Browser Use Hackathon. It automates navigating government portals (USCIS, CEAC, I-94), filling forms using stored user data, and managing multi-language interactions.

### Architecture
- **Frontend:** Next.js 16 (App Router) + Convex (Real-time backend).
- **Agent Service:** Python FastAPI (Agent orchestration + Browser automation).
- **Integration Layer:** Frontend proxies `/api/agent/*` requests to the Python service (Port 8000).

### Key Technologies (Sponsor Integrations)
- **Browser Use:** Web automation with `sensitive_data` PII injection.
- **Supermemory:** User profile storage and cross-filing field reuse.
- **Convex:** 6-table schema for real-time filing state and activity logs.
- **Dedalus Labs:** Multi-model routing and conditional form branching.
- **Laminar:** Auto-instrumentation and browser session replay observability.
- **AgentMail:** Email notifications with mandatory UPL (Unauthorized Practice of Law) disclaimers.
- **MongoDB:** Knowledge base and navigation pattern storage.
- **MiniMax:** Text-to-Speech for agent chat responses.
- **HUD:** Accuracy benchmarking.
- **Daytona:** Sandboxed execution for browser instances.

---

## Building and Running

### Prerequisites
- Node.js 18+ (v25 recommended)
- Python 3.11+ (v3.13 recommended)
- Single `.env.local` file in the project root (see `.env.example`).

### Commands

#### Frontend (`/frontend`)
```bash
npm install
npm run dev        # Local UI on localhost:3000
npm run build      # Production build check
npm run lint       # ESLint check
npx convex dev --once --configure=new  # Initial Convex setup
```

#### Agent Service (`/agent`)
```bash
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python main.py     # FastAPI on localhost:8000 with hot reload
```
*Note: Both services must run simultaneously for full functionality.*

---

## Development Conventions

### General Mandates
- **Environment:** Use the root `.env.local` for shared configuration. Never commit this file.
- **PII Protection:** Never send raw PII to the LLM. Use `pii_utils` for redaction. Injected PII must be domain-restricted to `ALLOWED_DOMAINS` (USCIS, login.gov).
- **LLM Usage:** Exclusively use **OpenAI GPT-4o** (via Dedalus routing). No Anthropic dependencies should be introduced.
- **Legal Compliance:** All outgoing emails must include the `_LEGAL_FOOTER` UPL disclaimer (defined in `agent/email_service.py`).

### Frontend (Next.js/TypeScript)
- **Indentation:** 2-space.
- **Naming:** `PascalCase` for components, `camelCase` for variables/functions, `useX` for hooks.
- **API Pattern:** Follow the Next.js 16 async params pattern for routes (e.g., `params: Promise<{filingId: string}>`).
- **State:** Prefer Convex reactive queries for production state over local demo data.

### Agent (Python)
- **Style:** PEP 8 with 4-space indentation.
- **Naming:** `snake_case` for modules/functions, `PascalCase` for classes.
- **Orchestration:** Core logic resides in `filing_agent.py`. Use `DedalusRunner` in `orchestrator.py` for complex workflow branching.

### Testing & Validation
- **Linting:** Always run `npm run lint` before committing frontend changes.
- **Health Check:** Verify backend health via `GET http://localhost:8000/health`.
- **Instrumentation:** Ensure Laminar is initialized (`Laminar.initialize()`) in entry points for observability.

---

## Key Files and Directories
- `frontend/src/app/api/agent/`: Proxy routes to the agent service.
- `frontend/convex/schema.ts`: Defines the 6-table reactive database schema.
- `agent/config.py`: Central configuration and `FORM_CONFIGS` for supported filings.
- `agent/filing_agent.py`: Central `FilingAgent` class orchestrating all sponsor services.
- `tasks/`: Implementation plans and track-specific documentation.
