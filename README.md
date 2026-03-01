# ImmiFile Agent

AI-powered immigration document filing assistant built for the Browser Use Hackathon at YC.

ImmiFile navigates government portals (USCIS, CEAC, I-94), fills in forms from long-context user data, supports multi-language translation, and manages multiple filing types in parallel tabs.

## Architecture

```
Frontend (Next.js 16 + Convex)  →  localhost:3000
    ↕  proxies /api/agent/*
Agent Service (FastAPI + Python) →  localhost:8000
    ↕
┌─────────────┬──────────────┬──────────────┐
│ Supermemory  │   MongoDB    │  AgentMail   │
│ User memory  │ Docs + RAG   │ Email comms  │
└──────┬───────┴──────┬───────┴──────┬───────┘
       └──────────────┼──────────────┘
                      ↕
        Agent Orchestration (Dedalus Labs)
                      ↕
        Browser Automation (Browser Use)
                      ↕
        Observability (Laminar - session replay)
                      ↕
        Voice Narration (MiniMax TTS)
```

## Sponsor Integrations (11)

| Sponsor          | Role              | Integration                                                              |
| ---------------- | ----------------- | ------------------------------------------------------------------------ |
| **Browser Use**  | Web automation    | Navigates USCIS portals, fills forms with `sensitive_data` PII injection |
| **Supermemory**  | User memory       | Profile storage, cross-filing field reuse, progress tracking             |
| **Convex**       | Real-time backend | 6-table schema, reactive queries, filing state machine                   |
| **Dedalus Labs** | Orchestration     | Multi-model routing, conditional form branching                          |
| **Vercel**       | Deployment        | Next.js frontend hosting                                                 |
| **Laminar**      | Observability     | Auto-instrumentation, browser session replay                             |
| **AgentMail**    | Email             | Filing confirmations, signature requests, UPL disclaimers                |
| **MongoDB**      | Document store    | Knowledge base, navigation pattern storage                               |
| **HUD**          | Evaluation        | Form-filling accuracy benchmarks                                         |
| **Daytona**      | Sandbox           | Sandboxed browser execution for safe testing                             |
| **MiniMax**      | Text-to-Speech    | Voice narration of agent chat responses (speech-2.6-hd)                  |

## Quick Start

### Prerequisites

- Node.js 18+ (tested with v25)
- Python 3.11+ (tested with 3.13)
- All API keys listed below

### 1. Clone the repo

```bash
git clone https://github.com/rishabhcli/browseruse-hackathon.git
cd browseruse-hackathon
```

### 2. Set up environment file

There is **one** env file for the entire project: `.env.local` in the project root. Both the frontend and the agent service read from it. It is gitignored — you must create it manually.

```bash
cat > .env.local << 'EOF'
# Convex
CONVEX_DEPLOYMENT=dev:dapper-shrimp-919
NEXT_PUBLIC_CONVEX_URL=https://dapper-shrimp-919.convex.cloud
NEXT_PUBLIC_CONVEX_SITE_URL=https://dapper-shrimp-919.convex.site

# OpenAI (GPT-4o — not Anthropic)
OPENAI_API_KEY=sk-proj-...

# Supermemory
SUPERMEMORY_API_KEY=sm_...

# Laminar
LMNR_PROJECT_API_KEY=...

# MongoDB Atlas
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/?appName=...
MONGODB_DATABASE=immifile

# AgentMail
AGENTMAIL_API_KEY=am_us_...

# Dedalus Labs
DEDALUS_API_KEY=dsk-live-...

# HUD
HUD_API_KEY=sk-hud-...

# Daytona
DAYTONA_API_KEY=dtn_...

# MiniMax TTS
MINIMAX_API_KEY=sk-api-...

# Agent settings
AGENT_PORT=8000
BROWSER_HEADLESS=false
USE_SANDBOX=false
BROWSER_USE_SERVICE_URL=http://localhost:8000
EOF
```

### 3. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Runs on http://localhost:3000.

### 4. Start the agent service

```bash
cd agent
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python main.py
```

Runs on http://localhost:8000 with hot reload.

**Both services must run simultaneously.** The frontend proxies all `/api/agent/*` routes to the Python service.

## API Endpoints

### Core

| Method | Endpoint            | Description                           |
| ------ | ------------------- | ------------------------------------- |
| GET    | `/health`           | Service health + all sponsor statuses |
| POST   | `/api/register`     | Register user, store in Supermemory   |
| POST   | `/api/chat`         | Chat with filing agent                |
| POST   | `/api/start-filing` | Launch async filing task              |
| POST   | `/api/tts`          | MiniMax text-to-speech (returns mp3)  |

### Human-in-the-Loop

| Method | Endpoint                            | Description                       |
| ------ | ----------------------------------- | --------------------------------- |
| POST   | `/api/resume/{filing_id}`           | Resume paused agent (MFA/CAPTCHA) |
| POST   | `/api/approve/{filing_id}`          | Approve filing for submission     |
| POST   | `/api/reject/{filing_id}`           | Reject with reason                |
| GET    | `/api/filing-status/{filing_id}`    | Get HITL status                   |
| GET    | `/api/signature-status/{filing_id}` | Check for wet-ink signature       |

### Auxiliary

| Method | Endpoint                    | Description                        |
| ------ | --------------------------- | ---------------------------------- |
| POST   | `/api/store-memory`         | Store fact in Supermemory          |
| GET    | `/api/user-profile/{email}` | Get user profile                   |
| GET    | `/api/knowledge/search`     | Search MongoDB knowledge base      |
| GET    | `/api/filing-config/{type}` | Get form config + Dedalus workflow |

## Project Structure

```
├── frontend/                    # Next.js 16 app
│   ├── convex/                 # Convex schema + backend functions
│   │   ├── schema.ts           # 6 tables, 11 filing statuses
│   │   ├── users.ts
│   │   ├── filings.ts
│   │   ├── agentSessions.ts
│   │   └── activityLog.ts
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx        # Onboarding → Dashboard
│   │   │   └── api/agent/      # Proxy routes to Python service
│   │   │       ├── chat/
│   │   │       ├── tts/        # MiniMax TTS proxy
│   │   │       ├── start-filing/
│   │   │       └── ...
│   │   ├── components/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── AgentChat.tsx   # Chat + TTS read-aloud button
│   │   │   ├── FilingCard.tsx
│   │   │   ├── ProgressTracker.tsx
│   │   │   ├── BrowserReplay.tsx
│   │   │   ├── DocumentUpload.tsx
│   │   │   └── ...
│   │   └── lib/
│   │       ├── utils.ts
│   │       └── i18n/           # Multi-language support
│
├── agent/                       # Python FastAPI service
│   ├── main.py                 # Server + Laminar init + TTS endpoint
│   ├── filing_agent.py         # Core agent (Browser Use + LLM)
│   ├── memory_service.py       # Supermemory integration
│   ├── document_store.py       # MongoDB integration
│   ├── email_service.py        # AgentMail integration
│   ├── orchestrator.py         # Dedalus Labs workflow engine
│   ├── tts_service.py          # MiniMax TTS integration
│   ├── evaluation.py           # HUD accuracy benchmarks
│   ├── sandbox.py              # Daytona sandboxed execution
│   ├── pii_utils.py            # PII redaction + sensitive_data builder
│   ├── config.py               # All env var loading
│   └── requirements.txt
│
├── .env.local                   # All env vars — single file (gitignored)
└── .env.example                 # Template for .env.local
```

## Supported Filing Types

| Type  | Form  | Description                 |
| ----- | ----- | --------------------------- |
| H-1B  | I-129 | Specialty Occupation Worker |
| H-4   | I-539 | Dependent of H-1B Holder    |
| I-130 | I-130 | Petition for Alien Relative |
| I-485 | I-485 | Adjustment of Status        |
| I-765 | I-765 | Employment Authorization    |
| I-131 | I-131 | Travel Document             |

## Key Features

- **Fill once, file everywhere** — Supermemory stores user data across all filings
- **Browser session replay** — Laminar provides full transparency into agent actions
- **Conditional branching** — Dedalus Labs handles complex government form logic
- **Multi-language support** — Agent communicates in user's preferred language
- **Voice narration** — MiniMax TTS reads agent responses aloud in 40+ languages
- **Human-in-the-loop** — Agent pauses for MFA, review gates, and signature requests
- **PII protection** — Sensitive data redacted from LLM, injected at DOM level on allowed domains only
- **Email integration** — Filing confirmations, doc intake, reminders with UPL disclaimers

## License

MIT
