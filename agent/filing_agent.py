"""Core filing agent - Browser Use + Laminar + LLM integration."""

import asyncio
import json
import time
from pathlib import Path
from langchain_openai import ChatOpenAI
from browser_use import Agent, Browser, BrowserProfile, ChatBrowserUse

from config import OPENAI_API_KEY, BROWSER_HEADLESS, FORM_CONFIGS, ALLOWED_DOMAINS, BROWSER_USE_API_KEY, USE_BROWSER_CLOUD, CLOUD_TIMEOUT
from memory_service import MemoryService
from document_store import DocumentStore
from email_service import EmailService
from orchestrator import FilingOrchestrator
from pii_utils import build_sensitive_data, redact_pii_from_context
from evaluation import EvaluationService
from sandbox import SandboxService

try:
    from lmnr import observe, Laminar
except ImportError:
    # Fallback: no-op decorator when lmnr is not installed
    def observe(**kwargs):
        def decorator(fn):
            return fn
        return decorator

    class Laminar:
        @staticmethod
        def get_trace_id():
            return None


class FilingAgent:
    """
    The core immigration filing agent.

    Combines:
    - Browser Use: Navigate government portals, fill forms
    - Laminar: Observability, browser session replay
    - Supermemory: User data across sessions
    - MongoDB: Document storage + knowledge base
    - AgentMail: Email communications
    - Dedalus Labs: Workflow orchestration
    - OpenAI GPT: LLM reasoning
    """

    # URL/title keywords that indicate a submission page
    _SUBMIT_INDICATORS = [
        "submit", "signature", "sign and file", "e-sign",
        "review and submit", "final review", "certify",
    ]

    # URL keywords that indicate a login/auth page (agent handles via sensitive_data)
    _LOGIN_INDICATORS = [
        "login.gov", "secure.login.gov", "idp.login.gov",
        "auth", "signin", "sign-in", "log-in",
    ]

    # URL keywords that indicate a 2FA/OTP page (need to fetch code from AgentMail)
    # Detection triggers after credentials have been entered (login_done flag)
    _OTP_INDICATORS = [
        "mfa", "two-factor", "two_factor", "2fa", "otp",
        "one-time", "authentication_methods",
        "myaccount.uscis.gov/auth",
        "secure.login.gov/login/two_factor",
    ]

    # The AgentMail inbox to poll for 2FA codes
    _LOGIN_EMAIL = "aliveamount533@agentmail.to"

    def __init__(self):
        self.memory = MemoryService()
        self.doc_store = DocumentStore()
        self.email = EmailService()
        self.orchestrator = FilingOrchestrator()

        self.evaluation = EvaluationService()
        self.sandbox = SandboxService()

        # Langchain LLM for chat and document extraction (.invoke())
        self.llm = ChatOpenAI(
            model="gpt-4o",
            api_key=OPENAI_API_KEY,
            temperature=0,
        )

        # Browser Use LLM — built-in model via Browser Use Cloud (uses BROWSER_USE_API_KEY)
        self.browser_llm = ChatBrowserUse()

        # HITL state
        self._current_agent: Agent | None = None
        # Filing -> Browser instance retained for review/cancel flows
        self._active_browsers: dict[str, Browser] = {}
        # filing_id -> {status, trace_id, gif_path, gif_filename, logs, task}
        self._filing_data: dict[str, dict] = {}

    def _log(self, filing_id: str, message: str) -> None:
        """Append a timestamped log entry for a filing."""
        entry = {"t": time.time(), "msg": message}
        if filing_id in self._filing_data:
            self._filing_data[filing_id].setdefault("logs", []).append(entry)
        print(f"[{filing_id}] {message}")
        # Write-through to MongoDB (fire-and-forget)
        try:
            asyncio.get_event_loop().create_task(
                self.doc_store.append_filing_log(filing_id, entry)
            )
        except Exception:
            pass

    def _log_step(self, filing_id: str, step_index: int, total_steps: int, step_name: str, status: str, detail: str = "") -> None:
        """Append a structured step log entry for a filing."""
        entry = {
            "t": time.time(),
            "msg": f"Step {step_index}/{total_steps}: {step_name}",
            "step": step_index,
            "total": total_steps,
            "step_name": step_name,
            "status": status,
            "detail": detail,
        }
        if filing_id in self._filing_data:
            self._filing_data[filing_id].setdefault("logs", []).append(entry)
            self._filing_data[filing_id]["current_step"] = step_index
            self._filing_data[filing_id]["total_steps"] = total_steps
            self._filing_data[filing_id]["step_name"] = step_name
        print(f"[{filing_id}] Step {step_index}/{total_steps}: {step_name} — {status} {detail}")
        # Write-through to MongoDB (fire-and-forget)
        try:
            asyncio.get_event_loop().create_task(
                self.doc_store.update_filing_status(
                    filing_id, status,
                    current_step=step_index, total_steps=total_steps, step_name=step_name,
                )
            )
            asyncio.get_event_loop().create_task(
                self.doc_store.append_filing_log(filing_id, entry)
            )
        except Exception:
            pass

    def _emit_event(self, event_queue: asyncio.Queue | None, event: dict) -> None:
        """Best-effort SSE event delivery without breaking agent callbacks."""
        if not event_queue:
            return
        try:
            event_queue.put_nowait(event)
        except asyncio.QueueFull:
            try:
                # Drop the oldest event and enqueue latest signal.
                event_queue.get_nowait()
                event_queue.put_nowait(event)
            except Exception:
                pass
        except Exception:
            pass

    async def _navigate_cloud_browser_to_start_url(
        self, cdp_url: str, start_url: str | None, filing_id: str | None
    ) -> None:
        """Pre-navigate cloud browser away from about:blank for consistent live view."""
        if not start_url:
            return
        try:
            from playwright.async_api import async_playwright
        except Exception as e:
            if filing_id:
                self._log(filing_id, f"Pre-navigation unavailable (playwright import failed): {e}")
            return

        playwright = None
        remote_browser = None
        try:
            playwright = await async_playwright().start()
            remote_browser = await playwright.chromium.connect_over_cdp(cdp_url)
            context = remote_browser.contexts[0] if remote_browser.contexts else await remote_browser.new_context()
            page = context.pages[0] if context.pages else await context.new_page()
            current_url = page.url or ""

            # Only force navigation when browser starts on a blank/error page.
            if current_url in ("", "about:blank") or current_url.startswith("chrome-error://"):
                await page.goto(start_url, wait_until="domcontentloaded", timeout=60_000)
                await page.wait_for_timeout(1_000)
                if filing_id:
                    self._log(filing_id, f"Pre-navigation complete: {start_url}")
        except Exception as e:
            if filing_id:
                self._log(filing_id, f"Pre-navigation warning: {e}")
        finally:
            if remote_browser:
                try:
                    await remote_browser.close()
                except Exception:
                    pass
            if playwright:
                try:
                    await playwright.stop()
                except Exception:
                    pass

    def _close_retained_browser_async(self, filing_id: str) -> None:
        """Close a retained cloud browser after approval/rejection/cancellation."""
        browser = self._active_browsers.pop(filing_id, None)
        if not browser:
            return

        async def _close() -> None:
            try:
                await browser.close()
            except Exception:
                pass

        try:
            asyncio.get_running_loop().create_task(_close())
        except RuntimeError:
            pass

    async def check_filing_readiness(self, user_id: str, filing_type: str) -> dict:
        """Check if user has all required documents/data before starting a filing."""
        config = FORM_CONFIGS.get(filing_type)
        if not config:
            return {"ready": False, "error": f"Unknown filing type: {filing_type}"}

        profile = self.memory.get_user_profile(user_id)
        facts = profile.get("facts", [])
        fact_text = " ".join([f.get("content", "") if isinstance(f, dict) else str(f) for f in facts])

        required_docs = config["required_docs"]
        found = []
        missing = []

        for doc_id in required_docs:
            keywords = doc_id.replace("_", " ").split()
            if any(kw.lower() in fact_text.lower() for kw in keywords):
                found.append(doc_id)
            else:
                missing.append(doc_id)

        return {
            "ready": len(missing) == 0,
            "filing_type": filing_type,
            "found_docs": found,
            "missing_docs": missing,
            "profile_facts_count": len(facts),
            "message": "Ready to file" if len(missing) == 0 else f"Missing {len(missing)} required document(s): {', '.join(missing)}"
        }

    @observe(name="start_filing")
    async def start_filing(
        self,
        user_id: str,
        user_email: str,
        filing_type: str,
        filing_id: str,
    ) -> dict:
        """
        Start the full filing workflow for a user.

        1. Load user profile from Supermemory
        2. Get filing workflow from Dedalus Labs
        3. Execute each step using Browser Use
        4. Track progress with Laminar
        5. Send notifications via AgentMail
        """
        # Capture Laminar trace ID (available immediately via @observe)
        trace_id = None
        try:
            trace_id = Laminar.get_trace_id()
        except Exception:
            pass

        # Per-filing GIF and conversation paths
        gif_path = f"./logs/filing_{filing_id}.gif"
        conversation_path = f"./logs/filing_{filing_id}_conversation.json"

        # Initialize filing data (may already be pre-initialized by main.py)
        if filing_id not in self._filing_data:
            self._filing_data[filing_id] = {"status": "in_progress"}
        self._filing_data[filing_id].update({
            "status": "in_progress",
            "trace_id": trace_id,
            "gif_path": gif_path,
            "gif_filename": f"filing_{filing_id}.gif",
        })
        # Persist to MongoDB
        try:
            await self.doc_store.upsert_filing(filing_id, {
                "filing_id": filing_id,
                "user_email": user_email,
                "filing_type": filing_type,
                "status": "in_progress",
                "trace_id": trace_id,
                "gif_path": gif_path,
            })
        except Exception as e:
            print(f"MongoDB filing persist warning: {e}")
        self._log(filing_id, f"Filing started — type={filing_type}, trace_id={trace_id}")

        config = FORM_CONFIGS.get(filing_type)
        if not config:
            self._filing_data[filing_id]["status"] = "error"
            self._log(filing_id, f"ERROR: Unknown filing type: {filing_type}")
            return {"status": "error", "message": f"Unknown filing type: {filing_type}"}

        TOTAL_STEPS = 11

        # Pre-flight: Check filing readiness
        readiness = await self.check_filing_readiness(user_id, filing_type)
        self._filing_data[filing_id]["readiness"] = readiness
        self._log(filing_id, f"Readiness check: ready={readiness['ready']}, found={len(readiness.get('found_docs', []))}, missing={len(readiness.get('missing_docs', []))}")
        if not readiness["ready"]:
            for doc in readiness.get("missing_docs", []):
                self._log(filing_id, f"WARNING: Missing document — {doc}")

        # Step 1: Load user profile from Supermemory (sync SDK)
        self._log_step(filing_id, 1, TOTAL_STEPS, "Load user profile", "started")
        user_profile = self.memory.get_user_profile(user_id)
        profile_context = self._format_profile_context(user_profile)
        self._log_step(filing_id, 1, TOTAL_STEPS, "Load user profile", "done", f"{len(user_profile.get('facts', []))} facts")

        # Step 2: Query MongoDB knowledge base for form-specific guidance (graceful degradation)
        self._log_step(filing_id, 2, TOTAL_STEPS, "Query knowledge base", "started")
        try:
            knowledge = await self.doc_store.search_knowledge(
                f"{filing_type} filing requirements instructions",
                category=filing_type.split("-")[0] if "-" in filing_type else filing_type,
            )
            self._log_step(filing_id, 2, TOTAL_STEPS, "Query knowledge base", "done", f"{len(knowledge)} results")
        except Exception as e:
            self._log_step(filing_id, 2, TOTAL_STEPS, "Query knowledge base", "warning", f"unavailable: {e}")
            knowledge = []
        knowledge_context = "\n".join([k.get("content", "") for k in knowledge])

        # Step 3: Send confirmation email via AgentMail (sync SDK)
        self._log_step(filing_id, 3, TOTAL_STEPS, "Send confirmation email", "started")
        self.email.send_filing_confirmation(user_email, filing_type, filing_id)
        self._log_step(filing_id, 3, TOTAL_STEPS, "Send confirmation email", "done")

        # Step 4: Load nav patterns + cross-filing data
        self._log_step(filing_id, 4, TOTAL_STEPS, "Load navigation patterns & field data", "started")
        try:
            nav_patterns = await self.doc_store.get_navigation_patterns(filing_type)
        except Exception:
            nav_patterns = []
        known_fields = self.memory.get_all_form_data(user_id)
        self._log_step(filing_id, 4, TOTAL_STEPS, "Load navigation patterns & field data", "done", f"{len(nav_patterns)} patterns, {len(known_fields)} fields")

        # Step 5: Build memory tools for Dedalus orchestrator
        self._log_step(filing_id, 5, TOTAL_STEPS, "Build memory tools", "started")
        memory_tools = self._build_memory_tools(user_id, filing_type)
        self._log_step(filing_id, 5, TOTAL_STEPS, "Build memory tools", "done")

        # Step 6: Run Dedalus Labs orchestration to plan the filing
        self._log_step(filing_id, 6, TOTAL_STEPS, "Run Dedalus orchestration", "started")
        orchestration_result = self.orchestrator.run_filing_orchestration(
            filing_type=filing_type,
            user_context=profile_context,
            knowledge_context=knowledge_context,
            memory_tools=memory_tools,
        )
        orchestration_output = orchestration_result.get("output", "")
        self._log_step(filing_id, 6, TOTAL_STEPS, "Run Dedalus orchestration", "done")

        # Step 7: Build the agent task with Dedalus orchestration output + cross-filing data
        self._log_step(filing_id, 7, TOTAL_STEPS, "Build agent task", "started")
        workflow = self.orchestrator.get_workflow_for_filing(filing_type)
        task = self._build_agent_task(
            filing_type=filing_type,
            config=config,
            profile_context=profile_context,
            knowledge_context=knowledge_context,
            workflow=workflow,
            orchestration_plan=orchestration_output,
            known_fields=known_fields,
            nav_patterns=nav_patterns,
        )
        self._log_step(filing_id, 7, TOTAL_STEPS, "Build agent task", "done")

        # Step 8: Execute with Browser Use (navigates portals and fills forms)
        self._log_step(filing_id, 8, TOTAL_STEPS, "Execute Browser Use agent", "started")
        try:
            result = await self._run_browser_agent(
                task, config, user_profile,
                gif_path=gif_path, conversation_path=conversation_path,
                filing_id=filing_id,
            )
        except asyncio.CancelledError:
            self._filing_data[filing_id]["status"] = "cancelled"
            self._log(filing_id, "Filing cancelled by user")
            return {"status": "cancelled", "message": "Filing cancelled by user"}

        self._log_step(filing_id, 8, TOTAL_STEPS, "Execute Browser Use agent", "done", f"status={result.get('status')}, steps={result.get('steps_taken', '?')}")

        # If the browser agent reported cancellation, stop here
        if result.get("status") == "cancelled":
            self._filing_data[filing_id]["status"] = "cancelled"
            return result

        # Step 9: Store filing progress in Supermemory + MongoDB
        self._log_step(filing_id, 9, TOTAL_STEPS, "Store filing progress", "started")
        self.memory.store_filing_progress(
            user_id, filing_type, filing_id,
            status=result.get("status", "unknown"),
            steps=result.get("steps_taken", 0),
        )
        urls_visited = result.get("urls_visited", [])
        if urls_visited:
            await self.doc_store.store_navigation_pattern(
                form_type=filing_type,
                urls=urls_visited,
                success=result.get("success", False),
                steps=result.get("steps_taken", 0),
            )
        self._log_step(filing_id, 9, TOTAL_STEPS, "Store filing progress", "done")

        # Step 9b: Check for confirmation email from mock site
        if result.get("status") == "completed":
            self._log(filing_id, "Checking for confirmation email...")
            try:
                confirmation = self.email.wait_for_confirmation(filing_id, timeout=30)
                if confirmation and confirmation.get("receipt_number"):
                    self._log(filing_id, f"Confirmation received — receipt: {confirmation['receipt_number']}")
                    result["receipt_number"] = confirmation["receipt_number"]
                else:
                    self._log(filing_id, "No confirmation email found (timeout or no match)")
            except Exception as e:
                self._log(filing_id, f"Confirmation check warning: {e}")

        # Step 10: Evaluate filing accuracy with HUD
        self._log_step(filing_id, 10, TOTAL_STEPS, "Evaluate with HUD", "started")
        self.evaluation.evaluate_filing(
            filing_id=filing_id,
            filing_type=filing_type,
            expected_fields=known_fields,
            result=result,
        )
        self._log_step(filing_id, 10, TOTAL_STEPS, "Evaluate with HUD", "done")

        # Step 11: Send status update (sync SDK)
        self._log_step(filing_id, 11, TOTAL_STEPS, "Send status update", "started")
        is_done = result.get("status") == "completed" and result.get("success", False)
        self.email.send_status_update(
            user_email,
            filing_type,
            progress=100 if is_done else 50,
            current_step=result.get("last_step", "In progress"),
        )
        self._log_step(filing_id, 11, TOTAL_STEPS, "Send status update", "done")

        # Update filing data with final status
        final_status = result.get("status", "unknown")
        self._filing_data[filing_id]["status"] = final_status
        try:
            await self.doc_store.update_filing_status(filing_id, final_status)
        except Exception:
            pass
        self._log(filing_id, f"Filing complete — final status: {final_status}")

        return result

    def _build_memory_tools(self, user_id: str, filing_type: str) -> list:
        """Build Supermemory-backed tool functions for the Dedalus orchestrator."""
        memory = self.memory

        def lookup_user_field(field_name: str) -> str:
            """Look up a previously stored field value for this user from Supermemory."""
            value = memory.get_field_value(user_id, field_name)
            return json.dumps({"field": field_name, "value": value or "[NOT FOUND]"})

        def store_user_field(field_name: str, value: str) -> str:
            """Store a resolved field value in Supermemory for cross-filing reuse."""
            memory.store_form_data(user_id, filing_type, field_name, value)
            return json.dumps({"stored": True, "field": field_name})

        return [lookup_user_field, store_user_field]

    def _format_profile_context(self, profile: dict) -> str:
        """Format user profile facts into context for the agent.

        PII values (SSN, passport, etc.) are redacted from the text context.
        Real values are injected at the DOM level via Browser Use sensitive_data.
        """
        facts = profile.get("facts", [])
        if not facts:
            return "No stored user profile data. The agent will need to ask for information."

        fact_texts = []
        for fact in facts:
            content = fact.get("content", "")
            if content:
                fact_texts.append(f"- {content}")

        raw_context = f"User profile ({len(fact_texts)} stored facts):\n" + "\n".join(fact_texts)

        # Redact PII so the LLM never sees real SSNs, passport numbers, etc.
        return redact_pii_from_context(raw_context, facts)

    def _build_agent_task(
        self,
        filing_type: str,
        config: dict,
        profile_context: str,
        knowledge_context: str,
        workflow: dict,
        orchestration_plan: str = "",
        known_fields: dict | None = None,
        nav_patterns: list | None = None,
    ) -> str:
        """Build the task description for the Browser Use agent."""
        steps_text = "\n".join([f"  {i+1}. {s}" for i, s in enumerate(config["steps"])])
        branches = workflow.get("branches", [])
        branches_text = "\n".join(
            [f"  - If '{b['question']}' → {b['true_path']}" for b in branches]
        )

        plan_section = ""
        if orchestration_plan:
            plan_section = f"""
ORCHESTRATION PLAN (from Dedalus Labs analysis):
{orchestration_plan}

Follow this plan for field values and conditional branch decisions.
"""

        # Cross-filing field reuse from Supermemory
        fields_section = ""
        if known_fields:
            fields_lines = "\n".join(f"  - {k}: {v}" for k, v in known_fields.items())
            fields_section = f"""
PRE-FILLED DATA FROM PREVIOUS FILINGS (from Supermemory):
{fields_lines}

Use these values when filling matching fields. They have been verified in prior filings.
"""

        # Navigation patterns from MongoDB (self-healing DOM hints)
        nav_section = ""
        if nav_patterns:
            patterns_text = ""
            for i, p in enumerate(nav_patterns[:3]):
                urls = p.get("urls", [])
                if urls:
                    patterns_text += f"\n  Pattern {i+1} ({p.get('steps', '?')} steps): {' → '.join(urls[:8])}"
            if patterns_text:
                nav_section = f"""
KNOWN NAVIGATION PATTERNS for {filing_type} (from previous successful filings):
{patterns_text}

These URL sequences worked before. Use them as hints for expected portal flow.
"""

        # Filing-type-specific instructions
        type_specific_section = ""
        if filing_type == "I-765-OPT":
            type_specific_section = """
I-765 OPT-SPECIFIC INSTRUCTIONS:
- When asked to select an eligibility category, you MUST select "(c)(3)(B)" which is for
  "F-1 student post-completion Optional Practical Training (OPT)"
- Look for a dropdown, radio button, or selection list with eligibility categories
- The exact text may vary but look for "(c)(3)(B)" or "Post-Completion OPT" or "F-1 student"
- Do NOT select (c)(3)(A) (pre-completion OPT) or (c)(3)(C) (STEM OPT extension) — those are different
- You will also need to enter SEVIS ID and school/program information from the user profile
"""

        return f"""You are an immigration filing assistant helping a user file their {filing_type} application.

LEGAL DISCLAIMER — CLERICAL ASSISTANT ONLY:
You are a clerical filing assistant. You MUST NOT:
- Recommend which visa type or immigration benefit to file for
- Interpret immigration law, regulations, or policy guidance
- Advise on legal strategy, eligibility, or case merit
- Make judgments about the likelihood of approval
- Provide opinions on complex legal questions
You may ONLY fill form fields with user-provided data and flag fields that need user input.

FORM: {config['form_number']} - {config['description']}
URL: {config['url']}

USER PROFILE DATA:
{profile_context}

IMMIGRATION KNOWLEDGE:
{knowledge_context}
{plan_section}{fields_section}{nav_section}{type_specific_section}
FILING STEPS:
{steps_text}

CONDITIONAL BRANCHES (handle if encountered):
{branches_text}

INSTRUCTIONS:
1. Navigate to the USCIS portal for form {config['form_number']}
2. If redirected to login.gov, log in using <secret>login_email</secret> and <secret>login_password</secret>
3. If a 2FA/OTP code page appears, enter <secret>otp_code</secret> (it will be fetched automatically from email)
4. For each form field, first check the user profile data above
5. If data is not in the profile, fill with placeholder "[NEEDS USER INPUT]"
6. Handle any conditional questions by following the appropriate branch
7. DO NOT submit the form - stop at the review stage
8. Report all fields that were filled and any that need user input

IMPORTANT:
- Be extremely careful with personal information accuracy
- Double-check all dates, names, and numbers
- Note any fields where the user needs to make a choice
- When logging in, use the sensitive data tokens exactly as shown above
- After entering OTP, wait for the page to load before proceeding

USCIS PORTAL NAVIGATION TIPS (self-healing guidance):
- Login.gov may redirect through multiple pages before reaching the form — be patient
- myAccount pages load dynamically — wait for content to fully render before clicking
- If a page looks different from expected, describe what you see and adapt your approach
- Use aria-labels and visible form field labels to identify elements, not CSS selectors
- Government portals may have session timeouts — if you see a timeout page, start over
- CAPTCHA or MFA prompts should trigger a pause — do not attempt to solve CAPTCHAs
- Some USCIS pages use iframes — look inside iframes for form fields if not found in main page
"""

    async def _run_browser_agent(
        self, task: str, config: dict, user_profile: dict | None = None,
        gif_path: str = "./logs/last_filing.gif",
        conversation_path: str = "./logs/last_filing_conversation.json",
        filing_id: str | None = None,
    ) -> dict:
        """Execute the filing task using Browser Use."""

        # Set up event queue for SSE streaming
        event_queue: asyncio.Queue | None = None
        if filing_id and filing_id in self._filing_data:
            self._filing_data[filing_id].setdefault("event_queue", asyncio.Queue(maxsize=500))
            event_queue = self._filing_data[filing_id].get("event_queue")

        # Build PII-safe sensitive_data from Supermemory profile
        # Always build — includes login credentials even without user profile
        facts = user_profile.get("facts", []) if user_profile else []
        sensitive_data = build_sensitive_data(facts)

        # If the frontend pre-created a cloud browser (cdp_url provided),
        # use it so the live view iframe matches what the agent controls.
        has_cdp = (
            filing_id
            and filing_id in self._filing_data
            and self._filing_data[filing_id].get("cdp_url")
        )

        if USE_BROWSER_CLOUD or has_cdp:
            return await self._run_browser_agent_cloud(
                task, config, user_profile, gif_path, conversation_path,
                filing_id, sensitive_data, event_queue,
            )

        return await self._run_browser_agent_local(
            task, config, user_profile, gif_path, conversation_path,
            filing_id, sensitive_data, event_queue,
        )

    async def _run_browser_agent_cloud(
        self, task: str, config: dict, user_profile: dict | None,
        gif_path: str, conversation_path: str,
        filing_id: str | None, sensitive_data: dict | None,
        event_queue: asyncio.Queue | None,
    ) -> dict:
        """Cloud execution path — uses pre-created browser (CDP) when available,
        otherwise falls back to browser_use_sdk task creation."""

        # Check if a pre-created browser was provided by the frontend
        cdp_url = None
        live_url = None
        if filing_id and filing_id in self._filing_data:
            cdp_url = self._filing_data[filing_id].get("cdp_url")
            live_url = self._filing_data[filing_id].get("live_url")

        # If we have a pre-created browser with CDP URL, use Browser(cdp_url=...)
        # This connects the agent to the same browser the user is already watching
        if cdp_url:
            return await self._run_browser_agent_cdp(
                task, config, user_profile, gif_path, conversation_path,
                filing_id, sensitive_data, event_queue, cdp_url, live_url,
            )

        # Fallback: use browser-use SDK task creation
        return await self._run_browser_agent_cloud_sdk(
            task, config, user_profile, gif_path, conversation_path,
            filing_id, sensitive_data, event_queue,
        )

    async def _run_browser_agent_cdp(
        self, task: str, config: dict, user_profile: dict | None,
        gif_path: str, conversation_path: str,
        filing_id: str | None, sensitive_data: dict | None,
        event_queue: asyncio.Queue | None,
        cdp_url: str, live_url: str | None,
    ) -> dict:
        """Execute filing via a pre-created cloud browser using its CDP URL.
        The user already sees the live view in their browser — agent controls the same instance."""
        from browser_use import Agent, Browser, BrowserProfile

        browser = None
        stopped_for_review = False
        keep_browser_open = False
        run_agent = None

        try:
            self._log(filing_id, f"Connecting to pre-created cloud browser via CDP: {cdp_url[:60]}...")
            if live_url:
                self._log(filing_id, f"Cloud browser live view: {live_url}")
                self._emit_event(event_queue, {"type": "browser_created", "live_url": live_url, "t": time.time()})

            # Pre-navigation improves reliability when cloud browsers start on about:blank.
            await self._navigate_cloud_browser_to_start_url(cdp_url, config.get("url"), filing_id)

            profile = BrowserProfile(
                allowed_domains=ALLOWED_DOMAINS if sensitive_data else None,
            )
            browser = Browser(cdp_url=cdp_url, browser_profile=profile)
            if filing_id:
                self._active_browsers[filing_id] = browser

            logs_dir = Path("./logs")
            logs_dir.mkdir(exist_ok=True)

            login_seen = False

            def _on_step(browser_state, agent_output, step_number):
                nonlocal stopped_for_review, login_seen
                url = getattr(browser_state, "url", "") or ""
                url_lower = url.lower()
                if filing_id:
                    self._log(filing_id, f"Browser action: {url[:120]}")
                    if filing_id in self._filing_data:
                        self._filing_data[filing_id]["current_url"] = url
                self._emit_event(event_queue, {
                    "type": "step",
                    "step_number": step_number,
                    "url": url[:200],
                    "next_goal": getattr(agent_output, "next_goal", "") if agent_output else "",
                    "t": time.time(),
                })
                if any(kw in url_lower for kw in self._SUBMIT_INDICATORS):
                    stopped_for_review = True
                    if filing_id:
                        self._log(filing_id, "Submission page detected — pausing for review")
                    self._emit_event(event_queue, {"type": "review_gate", "t": time.time()})
                # Track when login page is visited (credentials will be entered)
                if any(kw in url_lower for kw in self._LOGIN_INDICATORS):
                    login_seen = True
                # Auto-detect 2FA/OTP pages — fetch code from AgentMail and inject
                # Only triggers after we've seen a login page (login_seen=True)
                otp_fetched = filing_id and self._filing_data.get(filing_id, {}).get("otp_fetched", False)
                if not stopped_for_review and not otp_fetched and login_seen and any(kw in url_lower for kw in self._OTP_INDICATORS):
                    if filing_id:
                        self._log(filing_id, "2FA/OTP page detected — fetching code from AgentMail")
                        self._emit_event(event_queue, {"type": "mfa_detected", "url": url[:200], "t": time.time()})
                    code = self.email.get_otp_code(self._LOGIN_EMAIL, timeout=60)
                    if code and sensitive_data:
                        for domain in sensitive_data:
                            sensitive_data[domain]["otp_code"] = code
                        if filing_id:
                            self._log(filing_id, f"OTP code retrieved and injected (length={len(code)})")
                            if filing_id in self._filing_data:
                                self._filing_data[filing_id]["otp_fetched"] = True
                    elif filing_id:
                        self._log(filing_id, "Could not retrieve OTP code — pausing for user")
                        if filing_id in self._filing_data:
                            self._filing_data[filing_id]["status"] = "paused_mfa"
                        self._emit_event(event_queue, {"type": "mfa_detected", "url": url[:200], "t": time.time()})
                        if self._current_agent:
                            self._current_agent.pause()

            async def _should_stop() -> bool:
                return stopped_for_review

            run_agent = Agent(
                task=task,
                llm=self.browser_llm,
                browser=browser,
                use_vision=True,
                max_actions_per_step=5,
                max_failures=3,
                save_conversation_path=conversation_path,
                generate_gif=gif_path,
                sensitive_data=sensitive_data,
                register_new_step_callback=_on_step,
                register_should_stop_callback=_should_stop,
            )
            self._current_agent = run_agent

            self._log(filing_id, "Agent starting on pre-created cloud browser...")
            result = await run_agent.run()
            output = result.final_result() if result else ""
            steps_taken = len(result.step_info()) if result else 0

            if stopped_for_review:
                status = "pending_review"
                keep_browser_open = True
                if filing_id and filing_id in self._filing_data:
                    self._filing_data[filing_id]["status"] = "pending_review"
            else:
                status = "completed"

            self._emit_event(event_queue, {
                "type": "review_gate" if stopped_for_review else "result",
                "t": time.time(),
            })

            return {
                "status": status,
                "success": status == "completed",
                "result": output or "",
                "errors": [],
                "steps_taken": steps_taken,
                "urls_visited": [],
                "last_step": config["steps"][-1],
                "stopped_for_review": stopped_for_review,
            }

        except asyncio.CancelledError:
            if filing_id:
                self._log(filing_id, "Filing cancelled by user")
            return {"status": "cancelled", "message": "Filing cancelled by user", "last_step": "Cancelled"}
        except Exception as e:
            if filing_id:
                self._log(filing_id, f"ERROR (CDP cloud browser): {e}")
            self._emit_event(event_queue, {"type": "error", "error": str(e), "t": time.time()})
            return {"status": "error", "message": str(e), "last_step": "Error during execution"}
        finally:
            if self._current_agent is run_agent:
                self._current_agent = None
            if browser:
                try:
                    if keep_browser_open and filing_id:
                        self._log(filing_id, "Keeping cloud browser open for review")
                    else:
                        await browser.close()
                        if filing_id:
                            self._active_browsers.pop(filing_id, None)
                except Exception:
                    pass

    async def _run_browser_agent_cloud_sdk(
        self, task: str, config: dict, user_profile: dict | None,
        gif_path: str, conversation_path: str,
        filing_id: str | None, sensitive_data: dict | None,
        event_queue: asyncio.Queue | None,
    ) -> dict:
        """Fallback cloud execution path using browser-use-sdk."""
        from browser_use_sdk import AsyncBrowserUse

        client = AsyncBrowserUse(api_key=BROWSER_USE_API_KEY)
        stopped_for_review = False

        try:
            cloud_task = await client.tasks.create_task(
                task=task,
                llm="claude-sonnet-4-5-20250929",
            )

            # Capture live_url from SDK task/session metadata.
            live_url = getattr(cloud_task, "live_url", None) or getattr(cloud_task, "liveUrl", None)
            try:
                session = await client.sessions.get(cloud_task.session_id)
                live_url = (
                    getattr(session, "live_url", None)
                    or getattr(session, "liveUrl", None)
                    or live_url
                )
            except Exception:
                pass

            if filing_id and filing_id in self._filing_data:
                self._filing_data[filing_id]["live_url"] = live_url
            if live_url:
                self._emit_event(event_queue, {"type": "browser_created", "live_url": live_url, "t": time.time()})
                self._log(filing_id, f"Cloud browser live view: {live_url}")
            else:
                self._log(filing_id, "Cloud browser live view unavailable from SDK metadata")

            # Stream steps from the cloud task
            step_count = 0
            login_seen = False
            async for step in cloud_task.stream():
                step_count += 1
                url = getattr(step, "url", "") or ""
                url_lower = url.lower()
                if filing_id:
                    self._log(filing_id, f"Browser action: {url[:120]}")
                    if filing_id in self._filing_data:
                        self._filing_data[filing_id]["current_url"] = url
                self._emit_event(event_queue, {
                    "type": "step",
                    "step_number": getattr(step, "number", step_count),
                    "url": url[:200],
                    "next_goal": getattr(step, "next_goal", ""),
                    "t": time.time(),
                })

                # Submission page detection
                if any(kw in url_lower for kw in self._SUBMIT_INDICATORS):
                    stopped_for_review = True
                    if filing_id:
                        self._log(filing_id, "Submission page detected — pausing for review")
                    self._emit_event(event_queue, {"type": "review_gate", "t": time.time()})
                    try:
                        await client.tasks.stop(cloud_task.id)
                    except Exception:
                        pass
                    break
                # Track login page visits
                if any(kw in url_lower for kw in self._LOGIN_INDICATORS):
                    login_seen = True
                # Auto-detect 2FA/OTP pages — fetch code from AgentMail
                otp_fetched = filing_id and self._filing_data.get(filing_id, {}).get("otp_fetched", False)
                if not stopped_for_review and not otp_fetched and login_seen and any(kw in url_lower for kw in self._OTP_INDICATORS):
                    if filing_id:
                        self._log(filing_id, "2FA/OTP page detected — fetching code from AgentMail")
                        self._emit_event(event_queue, {"type": "mfa_detected", "url": url[:200], "t": time.time()})
                    code = self.email.get_otp_code(self._LOGIN_EMAIL, timeout=60)
                    if code:
                        if filing_id and filing_id in self._filing_data:
                            self._filing_data[filing_id]["otp_fetched"] = True
                        if filing_id:
                            self._log(filing_id, f"OTP code retrieved (length={len(code)}) — cloud SDK cannot inject, pausing")
                        # Cloud SDK doesn't support sensitive_data mutation; pause for user
                        if filing_id and filing_id in self._filing_data:
                            self._filing_data[filing_id]["status"] = "paused_mfa"
                            self._filing_data[filing_id]["otp_code"] = code
                        self._emit_event(event_queue, {"type": "mfa_detected", "url": url[:200], "otp_code": code, "t": time.time()})
                        try:
                            await client.tasks.stop(cloud_task.id)
                        except Exception:
                            pass
                        break

            # Get final result
            result = await client.tasks.get(cloud_task.id)
            output = getattr(result, "output", "") or ""
            status_str = getattr(result, "status", "finished")

            if stopped_for_review:
                status = "pending_review"
                if filing_id and filing_id in self._filing_data:
                    self._filing_data[filing_id]["status"] = "pending_review"
            elif status_str == "finished":
                status = "completed"
            else:
                status = "incomplete"

            self._emit_event(event_queue, {
                "type": "review_gate" if stopped_for_review else "result",
                "t": time.time(),
            })

            return {
                "status": status,
                "success": status == "completed",
                "result": output,
                "errors": [],
                "steps_taken": step_count,
                "urls_visited": [],
                "last_step": config["steps"][-1],
                "stopped_for_review": stopped_for_review,
            }

        except asyncio.CancelledError:
            if filing_id:
                self._log(filing_id, "Filing cancelled by user")
            return {"status": "cancelled", "message": "Filing cancelled by user", "last_step": "Cancelled"}
        except Exception as e:
            if filing_id:
                self._log(filing_id, f"ERROR: {e}")
            self._emit_event(event_queue, {"type": "error", "error": str(e), "t": time.time()})
            return {"status": "error", "message": str(e), "last_step": "Error during execution"}

    async def _run_browser_agent_local(
        self, task: str, config: dict, user_profile: dict | None,
        gif_path: str, conversation_path: str,
        filing_id: str | None, sensitive_data: dict | None,
        event_queue: asyncio.Queue | None,
    ) -> dict:
        """Local execution path using browser-use Agent directly."""
        browser = None
        sandbox_active = False

        # Daytona sandbox for local mode
        if self.sandbox.is_enabled():
            sandbox_result = self.sandbox.create_sandbox(
                name=f"immifile-{config.get('form_number', 'agent')}"
            )
            sandbox_active = sandbox_result.get("status") == "created"
            if sandbox_active:
                print(f"Daytona sandbox active: {sandbox_result.get('sandbox_id')}")

        try:
            profile = BrowserProfile(
                headless=BROWSER_HEADLESS or sandbox_active,
                minimum_wait_page_load_time=3.0,
                wait_between_actions=1.0,
                allowed_domains=ALLOWED_DOMAINS if sensitive_data else None,
            )
            browser = Browser(browser_profile=profile)

            # Ensure logs directory exists for conversation + GIF recording
            logs_dir = Path("./logs")
            logs_dir.mkdir(exist_ok=True)

            # Pre-submission review gate: step callback sets flag, should_stop reads it
            stopped_for_review = False
            login_seen = False

            def _on_step(browser_state, agent_output, step_number):
                """Step callback — receives BrowserStateSummary with current URL."""
                nonlocal stopped_for_review, login_seen
                url = getattr(browser_state, "url", "") or ""
                url_lower = url.lower()
                if filing_id:
                    self._log(filing_id, f"Browser action: {url[:120]}")
                    if filing_id in self._filing_data:
                        self._filing_data[filing_id]["current_url"] = url
                self._emit_event(event_queue, {
                    "type": "step",
                    "step_number": step_number,
                    "url": url[:200],
                    "t": time.time(),
                })
                if any(kw in url_lower for kw in self._SUBMIT_INDICATORS):
                    stopped_for_review = True
                    if filing_id:
                        self._log(filing_id, "Submission page detected — pausing for review")
                    self._emit_event(event_queue, {"type": "review_gate", "t": time.time()})
                # Track when login page is visited (credentials will be entered)
                if any(kw in url_lower for kw in self._LOGIN_INDICATORS):
                    login_seen = True
                # Auto-detect 2FA/OTP pages — fetch code from AgentMail and inject
                otp_fetched = filing_id and self._filing_data.get(filing_id, {}).get("otp_fetched", False)
                if not stopped_for_review and not otp_fetched and login_seen and any(kw in url_lower for kw in self._OTP_INDICATORS):
                    if filing_id:
                        self._log(filing_id, "2FA/OTP page detected — fetching code from AgentMail")
                        self._emit_event(event_queue, {"type": "mfa_detected", "url": url[:200], "t": time.time()})
                    code = self.email.get_otp_code(self._LOGIN_EMAIL, timeout=60)
                    if code and sensitive_data:
                        for domain in sensitive_data:
                            sensitive_data[domain]["otp_code"] = code
                        if filing_id:
                            self._log(filing_id, f"OTP code retrieved and injected (length={len(code)})")
                            if filing_id in self._filing_data:
                                self._filing_data[filing_id]["otp_fetched"] = True
                    elif filing_id:
                        self._log(filing_id, "Could not retrieve OTP code — pausing for user")
                        if filing_id in self._filing_data:
                            self._filing_data[filing_id]["status"] = "paused_mfa"
                        self._emit_event(event_queue, {"type": "mfa_detected", "url": url[:200], "t": time.time()})
                        if self._current_agent:
                            self._current_agent.pause()

            async def _should_stop() -> bool:
                """Async callback — Browser Use calls this with no args each step."""
                return stopped_for_review

            agent = Agent(
                task=task,
                llm=self.browser_llm,
                browser=browser,
                use_vision=True,
                max_actions_per_step=5,
                max_failures=3,
                save_conversation_path=conversation_path,
                generate_gif=gif_path,
                sensitive_data=sensitive_data,
                register_new_step_callback=_on_step,
                register_should_stop_callback=_should_stop,
            )

            # Store agent reference for HITL pause/resume
            self._current_agent = agent

            history = await agent.run(max_steps=50)

            status = "completed" if history.is_done() else "incomplete"
            if stopped_for_review:
                status = "pending_review"
                # Extract review data from conversation history for the review panel
                if filing_id:
                    try:
                        review_data = self._extract_review_data(conversation_path, config)
                        self._filing_data[filing_id]["review_data"] = review_data
                    except Exception as e:
                        print(f"Review data extraction warning: {e}")

            self._emit_event(event_queue, {
                "type": "review_gate" if stopped_for_review else "result",
                "t": time.time(),
            })

            return {
                "status": status,
                "success": history.is_successful() if not stopped_for_review else False,
                "result": history.final_result() or "",
                "errors": history.errors() if history.has_errors() else [],
                "steps_taken": history.number_of_steps(),
                "urls_visited": history.urls(),
                "last_step": config["steps"][-1],
                "stopped_for_review": stopped_for_review,
            }

        except asyncio.CancelledError:
            if filing_id:
                self._log(filing_id, "Filing cancelled by user")
            return {
                "status": "cancelled",
                "message": "Filing cancelled by user",
                "last_step": "Cancelled",
            }
        except Exception as e:
            if filing_id:
                self._log(filing_id, f"ERROR: {e}")
            self._emit_event(event_queue, {"type": "error", "error": str(e), "t": time.time()})
            return {
                "status": "error",
                "message": str(e),
                "last_step": "Error during execution",
            }
        finally:
            self._current_agent = None
            if browser:
                await browser.kill()
            if sandbox_active:
                self.sandbox.destroy_sandbox()

    # --- HITL: Pause / Resume / Approve / Reject ---

    async def pause_agent(self, filing_id: str) -> dict:
        """Pause the running agent (e.g., for MFA intervention)."""
        if self._current_agent:
            self._current_agent.pause()
            if filing_id in self._filing_data:
                self._filing_data[filing_id]["status"] = "paused_mfa"
            return {"status": "paused"}
        return {"status": "error", "message": "No active agent"}

    async def resume_agent(self, filing_id: str) -> dict:
        """Resume a paused agent after user completes MFA or intervention."""
        if self._current_agent:
            self._current_agent.resume()
            if filing_id in self._filing_data:
                self._filing_data[filing_id]["status"] = "in_progress"
                self._filing_data[filing_id]["login_paused"] = False
            return {"status": "resumed"}
        return {"status": "error", "message": "No paused agent"}

    def approve_submission(self, filing_id: str) -> dict:
        """Approve a filing for submission after review."""
        if filing_id in self._filing_data:
            self._filing_data[filing_id]["status"] = "approved"
        self._close_retained_browser_async(filing_id)
        return {"status": "approved", "filing_id": filing_id}

    def reject_submission(self, filing_id: str, reason: str = "") -> dict:
        """Reject a filing and request revisions."""
        if filing_id in self._filing_data:
            self._filing_data[filing_id]["status"] = "rejected"
        self._close_retained_browser_async(filing_id)
        return {"status": "rejected", "filing_id": filing_id, "reason": reason}

    def _extract_review_data(self, conversation_path: str, config: dict) -> dict:
        """Extract filled fields from Browser Use conversation log for review panel."""
        fields: list[dict] = []
        errors: list[str] = []
        urls_visited: list[str] = []

        try:
            with open(conversation_path, "r") as f:
                conversation = json.load(f)
        except (FileNotFoundError, json.JSONDecodeError):
            conversation = []

        # Scan conversation for field fills and errors
        for entry in conversation:
            content = str(entry.get("content", ""))
            # Detect field fills
            if "fill" in content.lower() or "type" in content.lower() or "enter" in content.lower():
                # Try to extract field name -> value
                for line in content.split("\n"):
                    if ":" in line and len(line) < 200:
                        parts = line.split(":", 1)
                        if len(parts) == 2:
                            name = parts[0].strip().strip("-").strip("*").strip()
                            value = parts[1].strip()
                            if name and value and len(name) < 60:
                                status = "error" if "[NEEDS USER INPUT]" in value else "filled"
                                fields.append({"name": name, "value": value, "status": status})
            if "error" in content.lower():
                for line in content.split("\n"):
                    if "error" in line.lower() and len(line) < 200:
                        errors.append(line.strip())
            # Collect URLs
            if "http" in content:
                import re
                for url in re.findall(r'https?://[^\s"\'<>]+', content):
                    if url not in urls_visited:
                        urls_visited.append(url)

        # Deduplicate fields (keep last occurrence)
        seen: dict[str, dict] = {}
        for f in fields:
            seen[f["name"]] = f
        unique_fields = list(seen.values())

        # Organize by form sections if available
        sections = config.get("form_sections", [])

        return {
            "fields": unique_fields,
            "errors": errors[:10],
            "urls_visited": urls_visited[:20],
            "form_sections": sections,
            "needs_input_count": sum(1 for f in unique_fields if f.get("status") == "error"),
            "filled_count": sum(1 for f in unique_fields if f.get("status") == "filled"),
        }

    def get_filing_data(self, filing_id: str) -> dict:
        """Get the current HITL data for a filing (status, trace_id, gif_path)."""
        return self._filing_data.get(filing_id, {"status": "unknown"})

    async def cancel_filing(self, filing_id: str) -> dict:
        """Cancel a running filing — kills browser, cancels asyncio task."""
        data = self._filing_data.get(filing_id)
        if not data:
            return {"status": "error", "message": "Unknown filing"}

        self._log(filing_id, "Cancel requested")

        # Kill the browser first so the agent stops navigating
        if self._current_agent:
            try:
                browser = self._current_agent.browser
                if browser:
                    await browser.kill()
            except Exception:
                pass

        retained_browser = self._active_browsers.pop(filing_id, None)
        if retained_browser:
            try:
                await retained_browser.close()
            except Exception:
                pass

        # Cancel the asyncio task
        task = data.get("task")
        if task and not task.done():
            task.cancel()

        data["status"] = "cancelled"
        self._current_agent = None
        self._log(filing_id, "Filing cancelled")
        return {"status": "cancelled", "filing_id": filing_id}

    def get_filing_logs(self, filing_id: str) -> list:
        """Return log entries for a filing."""
        data = self._filing_data.get(filing_id)
        if not data:
            return []
        return data.get("logs", [])

    async def chat(self, user_id: str, message: str, filing_type: str) -> str:
        """
        Handle a chat message from the user about their filing.
        Uses Supermemory for context and MongoDB for knowledge.
        """
        # Get user context from Supermemory (sync SDK)
        memories = self.memory.search_memory(user_id, message, limit=5)
        memory_context = "\n".join([m.get("content", "") for m in memories])

        # Get relevant knowledge from MongoDB (async, graceful degradation)
        try:
            knowledge = await self.doc_store.search_knowledge(message, limit=3)
        except Exception as e:
            print(f"MongoDB knowledge search unavailable: {e}")
            knowledge = []
        knowledge_context = "\n".join([k.get("content", "") for k in knowledge])

        # Build prompt
        prompt = f"""You are an immigration filing assistant. Help the user with their {filing_type} filing.

IMPORTANT: You are a clerical assistant only. Do not recommend visa types, interpret immigration law, or provide legal advice. Only help with form filling based on user-provided data.

User's stored information:
{memory_context if memory_context else "No stored information yet."}

Immigration knowledge:
{knowledge_context if knowledge_context else "No specific knowledge found."}

User message: {message}

Provide helpful, accurate information. If the user provides personal information,
note that it will be stored for use in their filing. Be concise and clear."""

        response = self.llm.invoke(prompt)

        # Store any new information the user provides in Supermemory (sync SDK)
        field_keywords = {
            "my name": "full_name",
            "passport": "passport_number",
            "born": "date_of_birth",
            "date of birth": "date_of_birth",
            "address": "address",
            "employer": "employer_name",
            "i work": "employer_name",
            "my number": "phone_number",
            "social security": "ssn",
            "ssn": "ssn",
            "a-number": "a_number",
            "alien number": "a_number",
        }

        msg_lower = message.lower()
        matched_field = None
        for keyword, field_name in field_keywords.items():
            if keyword in msg_lower:
                matched_field = field_name
                break

        if matched_field:
            # Store as raw memory
            self.memory.add_memory(
                user_id,
                f"User provided: {message}",
                metadata={"source": "chat", "filing_type": filing_type},
            )
            # Also store as structured form data for cross-filing reuse
            self.memory.store_form_data(user_id, "common", matched_field, message)

        return response.content

    async def process_document(self, user_id: str, doc_type: str, filename: str, content: bytes) -> dict:
        """
        Process an uploaded document - extract data, store in MongoDB,
        save key facts to Supermemory.
        """
        # Store raw document in MongoDB (async)
        doc_id = await self.doc_store.store_document(
            user_id=user_id,
            doc_type=doc_type,
            filename=filename,
            extracted_data={},
            raw_content=content,
        )

        # Use LLM to extract structured data
        extraction_prompt = f"""Extract all relevant immigration information from this {doc_type} document.
Return a JSON object with field names as keys and values. Use these field names where applicable:
full_name, date_of_birth, passport_number, passport_expiry, nationality, a_number, ssn,
address, employer_name, ein, job_title, start_date, end_date.
Return ONLY valid JSON."""

        response = self.llm.invoke(extraction_prompt)
        extracted_text = response.content

        # Store extracted data as a blob in Supermemory (sync SDK)
        self.memory.add_memory(
            user_id,
            f"Extracted from {doc_type} ({filename}): {extracted_text}",
            metadata={"doc_type": doc_type, "doc_id": doc_id},
        )

        # Also store individual fields for cross-filing reuse
        try:
            parsed = json.loads(extracted_text)
            if isinstance(parsed, dict):
                for field_name, value in parsed.items():
                    if value and str(value).strip():
                        self.memory.store_form_data(
                            user_id, doc_type, field_name, str(value)
                        )
        except (json.JSONDecodeError, TypeError):
            pass  # LLM didn't return valid JSON; blob storage above is sufficient

        return {
            "doc_id": doc_id,
            "extracted": extracted_text,
            "stored_in_memory": True,
        }

    async def close(self):
        """Clean up all service connections."""
        self.memory.close()
        await self.doc_store.close()
        await self.orchestrator.close()
