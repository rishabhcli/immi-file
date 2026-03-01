# Repository Guidelines

## Project Structure & Module Organization
This repo is a two-service app:
- `frontend/`: Next.js 16 App Router UI and API proxy routes (`src/app/api/agent/*`) plus Convex backend modules in `frontend/convex/`.
- `agent/`: FastAPI service (`main.py`) and integration modules (`filing_agent.py`, `memory_service.py`, `document_store.py`, `orchestrator.py`, etc.).
- `tasks/`: project task notes and implementation plans.
- `.env.local` (repo root): shared environment config for both services.

Keep runtime artifacts out of source control (for example generated files under `agent/logs/`).

## Build, Test, and Development Commands
Run from the indicated directory:

```bash
# frontend/
npm install
npm run dev        # local UI on :3000
npm run build      # production build check
npm run lint       # ESLint (Next.js + TypeScript rules)
npx convex dev --once --configure=new  # first-time Convex setup

# agent/
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python main.py     # FastAPI on :8000 (reload enabled)
```

Both services must run together; frontend routes under `/api/agent/*` proxy to the Python service.

## Coding Style & Naming Conventions
- TypeScript/React: 2-space indentation, strict typing, `PascalCase` components, `useX` hooks in `src/lib/hooks`.
- Python: PEP 8 style with 4-space indentation, `snake_case` modules/functions, `PascalCase` classes.
- Keep files focused: UI in `frontend/src/components`, shared utilities in `frontend/src/lib`, API handlers in route folders.
- Lint before opening a PR: `npm run lint`. No repo-wide auto-formatter is configured, so keep diffs tight and consistent.

## Testing Guidelines
There is no committed end-to-end test suite yet. Minimum validation for each change:
- `npm run lint`
- `npm run build`
- Start backend and verify health:

```bash
curl http://localhost:8000/health
```

When adding tests, use `*.test.ts(x)` for frontend and `agent/tests/test_*.py` (pytest) for backend.

## Commit & Pull Request Guidelines
- Follow the existing history style: short, imperative subjects (e.g., `Fix ...`, `Add ...`, `Resolve ...`).
- Keep one logical change per commit; avoid “WIP” commits in shared branches.
- PRs should include: purpose, affected areas (`frontend`, `agent`, `convex`), verification steps, linked issue/task, and screenshots/GIFs for UI changes.
- Call out any env var, schema, or API contract changes explicitly.

## Security & Configuration Tips
- Never commit secrets; `.env.local` is local-only.
- Treat user/profile data and replay/log artifacts as sensitive. Sanitize examples and avoid committing generated conversation dumps.
