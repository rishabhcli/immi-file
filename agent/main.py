"""FastAPI server for the immigration filing agent."""

import os
import ssl

# Fix SSL: Cisco Secure Access proxy intercepts TLS, so we need a combined CA bundle
# (certifi CAs + Cisco proxy CA chain) for all outbound HTTPS to verify correctly.
_ca_bundle = os.path.join(os.path.dirname(__file__), "combined_ca.pem")
if os.path.exists(_ca_bundle):
    os.environ["SSL_CERT_FILE"] = _ca_bundle
    os.environ["REQUESTS_CA_BUNDLE"] = _ca_bundle
    _orig_create_default_context = ssl.create_default_context
    def _patched_create_default_context(purpose=ssl.Purpose.SERVER_AUTH, *, cafile=None, capath=None, cadata=None):
        return _orig_create_default_context(purpose, cafile=cafile or _ca_bundle, capath=capath, cadata=cadata)
    ssl.create_default_context = _patched_create_default_context

import asyncio
import time
from contextlib import asynccontextmanager
from pathlib import Path

import json

from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, FileResponse, StreamingResponse
from pydantic import BaseModel

from config import AGENT_PORT, LAMINAR_API_KEY, MINIMAX_API_KEY, USE_MOCK_USCIS
from filing_agent import FilingAgent
from document_store import DocumentStore
from tts_service import TTSService


# Initialize Laminar for observability (one-line integration)
try:
    from lmnr import Laminar
    if LAMINAR_API_KEY:
        Laminar.initialize(project_api_key=LAMINAR_API_KEY)
        print("Laminar observability initialized - browser session replay enabled")
except ImportError:
    print("Laminar not available - observability disabled")
except Exception as e:
    print(f"Laminar initialization error: {e}")


agent: FilingAgent | None = None
tts: TTSService | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize and cleanup services."""
    global agent
    agent = FilingAgent()

    # Initialize MongoDB indexes and seed knowledge base
    try:
        await agent.doc_store.init_indexes()
        await agent.doc_store.seed_knowledge_base()
        print("MongoDB connected and seeded")

        # Restore persisted filing state from MongoDB
        all_filings = await agent.doc_store.filings.find({}, {"_id": 0}).to_list(length=500)
        for f in all_filings:
            fid = f.get("filing_id")
            if fid and fid not in agent._filing_data:
                agent._filing_data[fid] = {
                    "status": f.get("status", "unknown"),
                    "trace_id": f.get("trace_id"),
                    "gif_path": f.get("gif_path"),
                    "gif_filename": f.get("gif_filename"),
                    "current_step": f.get("current_step"),
                    "total_steps": f.get("total_steps"),
                    "step_name": f.get("step_name"),
                    "logs": f.get("logs", []),
                }
        if all_filings:
            print(f"Restored {len(all_filings)} filing(s) from MongoDB")
    except Exception as e:
        print(f"MongoDB init warning (will retry on use): {e}")

    # Create AgentMail inbox (sync SDK)
    try:
        agent.email.create_inbox("immifile-agent")
        print(f"AgentMail inbox created: {agent.email.inbox_address}")
    except Exception as e:
        print(f"AgentMail init warning: {e}")

    # Initialize MiniMax TTS
    global tts
    tts = TTSService()
    if MINIMAX_API_KEY:
        print("MiniMax TTS initialized - voice narration enabled")
    else:
        print("MiniMax TTS: no API key configured")

    # Start mock USCIS server for demo mode
    mock_server = None
    if USE_MOCK_USCIS:
        try:
            from mock_server import start_mock_server
            mock_server = start_mock_server()
        except Exception as e:
            print(f"Mock USCIS server warning: {e}")

    print(f"ImmiFile Agent started on port {AGENT_PORT}")
    print("Services: Browser Use, Supermemory, MongoDB, AgentMail, Dedalus Labs, Laminar, MiniMax TTS")
    if USE_MOCK_USCIS:
        print("Mock USCIS mode: ON — forms served locally instead of real USCIS")

    yield

    # Cleanup
    if mock_server:
        mock_server.shutdown()
    if agent:
        await agent.close()


app = FastAPI(
    title="ImmiFile Agent API",
    description="AI-powered immigration document filing agent",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Request Models ---

class RegisterRequest(BaseModel):
    name: str
    email: str
    language: str = "en"


class ChatRequest(BaseModel):
    message: str
    filing_type: str = "H-1B"
    user_email: str


class StartFilingRequest(BaseModel):
    filing_id: str
    filing_type: str
    user_email: str
    cdp_url: str | None = None   # Pre-created browser CDP URL from frontend
    live_url: str | None = None  # Pre-created browser live view URL from frontend


# --- API Endpoints ---

_startup_time = time.time()


@app.get("/health")
async def health_check():
    from config import HUD_API_KEY, DAYTONA_API_KEY, USE_SANDBOX

    services: dict[str, str] = {}
    critical_ok = True

    # MongoDB — critical
    try:
        if agent:
            status = await agent.doc_store.ping()
            services["mongodb"] = status
        else:
            services["mongodb"] = "agent not initialized"
            critical_ok = False
    except Exception as e:
        services["mongodb"] = f"error: {e}"
        critical_ok = False

    # Supermemory — critical
    try:
        if agent:
            status = agent.memory.ping()
            services["supermemory"] = status
        else:
            services["supermemory"] = "agent not initialized"
            critical_ok = False
    except Exception as e:
        services["supermemory"] = f"error: {e}"
        critical_ok = False

    # Optional services — just check config
    services["browser_use"] = "ready"
    services["agentmail"] = "configured" if agent else "unconfigured"
    services["dedalus"] = "configured" if agent else "unconfigured"
    services["laminar"] = "active" if LAMINAR_API_KEY else "unconfigured"
    services["hud"] = "configured" if HUD_API_KEY else "unconfigured"
    services["daytona"] = (
        f"configured (sandbox={'on' if USE_SANDBOX else 'off'})"
        if DAYTONA_API_KEY
        else "unconfigured"
    )
    services["minimax_tts"] = "configured" if MINIMAX_API_KEY else "unconfigured"

    # Determine overall status
    has_optional_errors = any(
        v.startswith("error") for k, v in services.items()
        if k not in ("mongodb", "supermemory")
    )
    if not critical_ok:
        overall = "unhealthy"
    elif has_optional_errors:
        overall = "degraded"
    else:
        overall = "healthy"

    return {
        "status": overall,
        "uptime_seconds": round(time.time() - _startup_time),
        "services": services,
    }


@app.post("/api/register")
async def register_user(request: RegisterRequest):
    """Register a new user and set up their Supermemory container."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")

    # Store initial user data in Supermemory
    user_id = request.email  # Use email as container tag

    agent.memory.add_memory(
        user_id,
        f"User name: {request.name}",
        metadata={"field": "name", "source": "registration"},
    )
    agent.memory.add_memory(
        user_id,
        f"User email: {request.email}",
        metadata={"field": "email", "source": "registration"},
    )
    agent.memory.add_memory(
        user_id,
        f"Preferred language: {request.language}",
        metadata={"field": "language", "source": "registration"},
    )

    return {
        "status": "registered",
        "user_id": user_id,
        "memory_container": user_id,
    }


SCHEDULING_KEYWORDS = {"appointment", "schedule", "biometrics", "interview", "infopass", "cita"}


@app.post("/api/chat")
async def chat(request: ChatRequest):
    """Chat with the immigration filing agent."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")

    response = await agent.chat(
        user_id=request.user_email,
        message=request.message,
        filing_type=request.filing_type,
    )

    # Check for scheduling intent
    message_lower = request.message.lower()
    action = None
    if any(kw in message_lower for kw in SCHEDULING_KEYWORDS):
        action = {"type": "open_scheduler", "filing_type": request.filing_type}

    result: dict = {"response": response}
    if action:
        result["action"] = action
    return result


@app.post("/api/start-filing")
async def start_filing(request: StartFilingRequest):
    """Start an automated filing process."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")

    # Pre-initialize filing data so polling works immediately
    agent._filing_data[request.filing_id] = {
        "status": "in_progress",
        "trace_id": None,
        "gif_path": f"./logs/filing_{request.filing_id}.gif",
        "gif_filename": f"filing_{request.filing_id}.gif",
        "event_queue": asyncio.Queue(maxsize=500),
        "cdp_url": request.cdp_url,      # Pre-created browser from frontend
        "live_url": request.live_url,     # Pre-created live view URL
    }

    # Run filing in background task and store task ref for cancellation
    bg_task = asyncio.create_task(
        agent.start_filing(
            user_id=request.user_email,
            user_email=request.user_email,
            filing_type=request.filing_type,
            filing_id=request.filing_id,
        )
    )
    agent._filing_data[request.filing_id]["task"] = bg_task

    return {
        "status": "started",
        "filing_id": request.filing_id,
        "filing_type": request.filing_type,
        "message": f"Filing {request.filing_type} started. The agent is navigating USCIS portals.",
    }


@app.post("/api/store-memory")
async def store_memory(user_email: str, content: str, metadata: dict | None = None):
    """Manually store a fact in user's Supermemory."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")

    result = agent.memory.add_memory(user_email, content, metadata)
    return result


@app.post("/api/upload-document")
async def upload_document(
    file: UploadFile = File(...),
    user_email: str = Form(...),
    doc_type: str = Form("other"),
    filing_type: str = Form(""),
):
    """Upload and process a document — stores in MongoDB, extracts data via LLM, saves to Supermemory."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")

    content = await file.read()
    result = await agent.process_document(
        user_id=user_email,
        doc_type=doc_type,
        filename=file.filename or "unknown",
        content=content,
    )
    return {
        "status": "processed",
        "doc_id": result.get("doc_id"),
        "extracted": result.get("extracted", ""),
        "stored_in_memory": result.get("stored_in_memory", False),
    }


@app.get("/api/user-profile/{user_email}")
async def get_user_profile(user_email: str):
    """Get user profile from Supermemory."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")

    profile = agent.memory.get_user_profile(user_email)
    return profile


@app.get("/api/knowledge/search")
async def search_knowledge(query: str, category: str | None = None):
    """Search the immigration knowledge base in MongoDB."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")

    results = await agent.doc_store.search_knowledge(query, category)
    return {"results": results}


class ReviewDecisionRequest(BaseModel):
    reason: str = ""


@app.post("/api/pause/{filing_id}")
async def pause_agent_endpoint(filing_id: str):
    """Pause a running agent (e.g., for MFA intervention)."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    result = await agent.pause_agent(filing_id)
    return result


@app.post("/api/resume/{filing_id}")
async def resume_agent(filing_id: str):
    """Resume a paused agent after MFA or user intervention."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    result = await agent.resume_agent(filing_id)
    return result


@app.post("/api/approve/{filing_id}")
async def approve_filing(filing_id: str):
    """Approve a filing for submission after review."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    return agent.approve_submission(filing_id)


@app.post("/api/reject/{filing_id}")
async def reject_filing(filing_id: str, request: ReviewDecisionRequest):
    """Reject a filing and request revisions."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    return agent.reject_submission(filing_id, request.reason)


@app.get("/api/filing-status/{filing_id}")
async def get_filing_status(filing_id: str):
    """Get current HITL status for a filing."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    data = agent.get_filing_data(filing_id)
    gif_path = data.get("gif_path")
    gif_available = bool(gif_path and Path(gif_path).exists())
    return {
        "filing_id": filing_id,
        "status": data.get("status", "unknown"),
        "trace_id": data.get("trace_id"),
        "gif_url": f"/api/filing-replay/{filing_id}" if gif_available else None,
        "current_step": data.get("current_step"),
        "total_steps": data.get("total_steps"),
        "step_name": data.get("step_name"),
        "live_url": data.get("live_url"),
    }


@app.get("/api/filing-replay/{filing_id}")
async def get_filing_replay(filing_id: str):
    """Serve the per-filing GIF recording."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    data = agent.get_filing_data(filing_id)
    gif_path = data.get("gif_path")
    if not gif_path or not Path(gif_path).exists():
        raise HTTPException(status_code=404, detail="Recording not available yet")
    return FileResponse(gif_path, media_type="image/gif", filename=data.get("gif_filename", "recording.gif"))


@app.get("/api/filing-events/{filing_id}")
async def filing_events_sse(filing_id: str):
    """SSE endpoint streaming real-time events for a filing."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")

    data = agent.get_filing_data(filing_id)
    if not data or data.get("status") == "unknown":
        raise HTTPException(status_code=404, detail="Filing not found")

    event_queue: asyncio.Queue | None = data.get("event_queue")

    async def event_generator():
        # Send initial state including live_url if already available
        initial = {
            "type": "init",
            "status": data.get("status"),
            "live_url": data.get("live_url"),
            "current_step": data.get("current_step"),
            "total_steps": data.get("total_steps"),
            "step_name": data.get("step_name"),
            "current_url": data.get("current_url"),
        }
        yield f"data: {json.dumps(initial)}\n\n"

        if not event_queue:
            return

        while True:
            try:
                event = await asyncio.wait_for(event_queue.get(), timeout=30.0)
                yield f"data: {json.dumps(event)}\n\n"

                # Terminal events end the stream
                if event.get("type") in ("result", "error"):
                    final_data = agent.get_filing_data(filing_id)
                    yield f"data: {json.dumps({'type': 'final', 'status': final_data.get('status')})}\n\n"
                    break
            except asyncio.TimeoutError:
                # Keep-alive ping
                yield f"data: {json.dumps({'type': 'ping'})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/cancel/{filing_id}")
async def cancel_filing(filing_id: str):
    """Cancel a running filing and kill the browser."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    result = await agent.cancel_filing(filing_id)
    return result


@app.get("/api/filing-logs/{filing_id}")
async def get_filing_logs(filing_id: str):
    """Get log entries for a filing (for debugging)."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    logs = agent.get_filing_logs(filing_id)
    return {"filing_id": filing_id, "logs": logs}


@app.get("/api/signature-status/{filing_id}")
async def signature_status(filing_id: str):
    """Check if a signed document has been received for a filing."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")

    result = agent.email.check_for_signature_reply(filing_id)
    return {
        "filing_id": filing_id,
        "signature_received": result is not None,
        "details": result,
    }


@app.get("/api/filing-config/{filing_type}")
async def get_filing_config(filing_type: str):
    """Get the configuration for a filing type."""
    from config import FORM_CONFIGS
    config = FORM_CONFIGS.get(filing_type)
    if not config:
        raise HTTPException(status_code=404, detail=f"Unknown filing type: {filing_type}")

    # Also get the workflow from Dedalus
    if agent:
        workflow = agent.orchestrator.get_workflow_for_filing(filing_type)
    else:
        workflow = {}

    return {
        "config": config,
        "workflow": workflow,
    }


class TTSRequest(BaseModel):
    text: str
    language: str = "English"


@app.post("/api/tts")
async def text_to_speech(request: TTSRequest):
    """Convert text to speech using MiniMax TTS."""
    if not tts:
        raise HTTPException(status_code=503, detail="TTS service not initialized")

    audio_bytes = await tts.synthesize(request.text, request.language)
    if audio_bytes is None:
        raise HTTPException(status_code=500, detail="TTS synthesis failed")

    return Response(content=audio_bytes, media_type="audio/mpeg")


class ScheduleRequest(BaseModel):
    user_email: str
    appointment_type: str = "biometrics"
    date: str | None = None
    time: str | None = None
    location: str | None = None


class MatchRepresentativeRequest(BaseModel):
    user_email: str
    case_type: str = "H-1B"
    language: str = "en"
    location: str | None = None


# Major USCIS offices for representative matching
USCIS_OFFICES = [
    {"name": "USCIS San Francisco Field Office", "city": "San Francisco", "state": "CA", "languages": ["en", "es", "zh"]},
    {"name": "USCIS Los Angeles Field Office", "city": "Los Angeles", "state": "CA", "languages": ["en", "es", "ko", "tl"]},
    {"name": "USCIS New York City Field Office", "city": "New York", "state": "NY", "languages": ["en", "es", "zh", "hi"]},
    {"name": "USCIS Houston Field Office", "city": "Houston", "state": "TX", "languages": ["en", "es", "vi"]},
    {"name": "USCIS Chicago Field Office", "city": "Chicago", "state": "IL", "languages": ["en", "es"]},
    {"name": "USCIS Miami Field Office", "city": "Miami", "state": "FL", "languages": ["en", "es", "pt"]},
]

# Mock time slots by appointment type
MOCK_SLOTS = {
    "biometrics": ["9:00 AM", "9:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "1:00 PM", "1:30 PM", "2:00 PM"],
    "interview": ["9:00 AM", "10:30 AM", "1:00 PM", "2:30 PM"],
    "infopass": ["9:00 AM", "10:00 AM", "11:00 AM", "1:00 PM", "2:00 PM", "3:00 PM"],
}


@app.post("/api/schedule/suggest")
async def schedule_suggest(request: ScheduleRequest):
    """Return mock available appointment slots based on user constraints."""
    slots = MOCK_SLOTS.get(request.appointment_type, MOCK_SLOTS["biometrics"])

    return {
        "status": "available",
        "appointment_type": request.appointment_type,
        "date": request.date,
        "available_slots": slots,
        "note": "These are mock slots. Real USCIS scheduling requires the official portal.",
    }


@app.post("/api/schedule/match-representative")
async def match_representative(request: MatchRepresentativeRequest):
    """Return best USCIS office match based on user language and location."""
    # Score offices by language match
    scored = []
    for office in USCIS_OFFICES:
        score = 0
        if request.language in office["languages"]:
            score += 2
        if request.location and request.location.lower() in office["city"].lower():
            score += 3
        scored.append({"office": office, "score": score})

    scored.sort(key=lambda x: x["score"], reverse=True)
    best = scored[0]["office"] if scored else USCIS_OFFICES[0]

    return {
        "matched_office": best,
        "reason": f"Best match for language '{request.language}'" + (f" near '{request.location}'" if request.location else ""),
        "disclaimer": "This is informational only. Book through official USCIS channels at uscis.gov.",
    }


@app.get("/api/filing-readiness/{filing_type}")
async def check_filing_readiness(filing_type: str, user_email: str):
    """Check if a user has all required documents before starting a filing."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    result = await agent.check_filing_readiness(user_email, filing_type)
    return result


@app.get("/api/filing-guide/{filing_type}")
async def get_filing_guide(filing_type: str):
    """Get a detailed guide for a specific filing type."""
    from config import FORM_CONFIGS
    config = FORM_CONFIGS.get(filing_type)
    if not config:
        raise HTTPException(status_code=404, detail=f"Unknown filing type: {filing_type}")
    return {
        "filing_type": filing_type,
        "form_number": config["form_number"],
        "description": config.get("human_description", config["description"]),
        "who_should_file": config.get("who_should_file", ""),
        "estimated_costs": config.get("estimated_costs", {}),
        "timeline": config.get("timeline", {}),
        "required_docs": config.get("required_docs_detailed", [{"id": d, "name": d.replace("_", " ").title()} for d in config["required_docs"]]),
        "common_mistakes": config.get("common_mistakes", []),
        "form_sections": config.get("form_sections", []),
        "steps": config["steps"],
    }


@app.get("/api/filing-review/{filing_id}")
async def get_filing_review(filing_id: str):
    """Get review data (filled fields, errors) for a filing pending review."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    data = agent.get_filing_data(filing_id)
    review_data = data.get("review_data", {})
    return {
        "filing_id": filing_id,
        "status": data.get("status", "unknown"),
        "fields": review_data.get("fields", []),
        "errors": review_data.get("errors", []),
        "urls_visited": review_data.get("urls_visited", []),
        "form_sections": review_data.get("form_sections", []),
        "needs_input_count": review_data.get("needs_input_count", 0),
        "filled_count": review_data.get("filled_count", 0),
    }


@app.get("/api/filing-state/{filing_id}")
async def get_filing_state(filing_id: str):
    """Combined endpoint returning status + logs + progress in a single response."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    data = agent.get_filing_data(filing_id)
    logs = data.get("logs", [])
    gif_path = data.get("gif_path")
    gif_available = bool(gif_path and Path(gif_path).exists())
    return {
        "filing_id": filing_id,
        "status": data.get("status", "unknown"),
        "trace_id": data.get("trace_id"),
        "gif_url": f"/api/filing-replay/{filing_id}" if gif_available else None,
        "current_step": data.get("current_step"),
        "total_steps": data.get("total_steps"),
        "step_name": data.get("step_name"),
        "current_url": data.get("current_url"),
        "live_url": data.get("live_url"),
        "logs": logs,
        "readiness": data.get("readiness"),
    }


@app.get("/api/filing-progress/{filing_id}")
async def get_filing_progress(filing_id: str):
    """Get step-level progress for an active filing."""
    if not agent:
        raise HTTPException(status_code=503, detail="Agent not initialized")
    data = agent.get_filing_data(filing_id)
    return {
        "filing_id": filing_id,
        "status": data.get("status", "unknown"),
        "current_step": data.get("current_step"),
        "total_steps": data.get("total_steps"),
        "step_name": data.get("step_name"),
        "current_url": data.get("current_url"),
        "trace_id": data.get("trace_id"),
        "readiness": data.get("readiness"),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=AGENT_PORT, reload=True)
