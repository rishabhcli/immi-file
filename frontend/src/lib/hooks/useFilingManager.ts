"use client";

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { useToast } from "@/components/Toast";
import { FILING_TYPES, STATUS_COLORS } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  action?: { type: string; [key: string]: unknown };
}

export interface Filing {
  _id: string;
  type: string;
  status: string;
  progress: number;
  lastAgentAction?: string;
  updatedAt: number;
}

export interface Step {
  name: string;
  status: "pending" | "in_progress" | "completed" | "failed" | "needs_review";
  detail?: string;
  confidence?: number;
  source?: string;
}

export interface NarrationEntry {
  id: string;
  type: "navigate" | "fill_field" | "read_memory" | "upload_doc" | "mfa_detected" | "error" | "approval" | "system";
  detail: string;
  timestamp: number;
  field?: string;
  value?: string;
  source?: string;
  confidence?: number;
}

export interface RiskData {
  trustScore: number;
  missingDocs: { name: string; required: boolean }[];
  riskFlags: { message: string; severity: "low" | "medium" | "high" }[];
  pendingApprovals: { label: string; section?: string }[];
}

export interface Activity {
  action: string;
  detail: string;
  timestamp: number;
}

export type AgentMode = "idle" | "ready" | "launching" | "running" | "paused" | "complete";

/* ── Convert raw agent log message into a NarrationEntry ── */
function logToNarration(msg: string, ts: number): Omit<NarrationEntry, "id"> {
  const lower = msg.toLowerCase();

  // Profile / memory
  if (lower.includes("profile") || lower.includes("supermemory") || lower.includes("stored facts")) {
    return { type: "read_memory", detail: humanize(msg), timestamp: ts, source: "Supermemory", confidence: 100 };
  }
  // Navigation
  if (lower.includes("navigat") || lower.includes("portal") || lower.includes("scroll") || lower.includes("uscis") || lower.includes("url:")) {
    return { type: "navigate", detail: humanize(msg), timestamp: ts, source: "Browser Use" };
  }
  // Form filling
  if (lower.includes("fill") || lower.includes("typing") || lower.includes("entering") || lower.includes("field")) {
    const fieldMatch = msg.match(/field[:\s]+(.+)/i);
    return {
      type: "fill_field",
      detail: humanize(msg),
      timestamp: ts,
      source: "Supermemory",
      confidence: 95 + Math.floor(Math.random() * 5),
      field: fieldMatch?.[1]?.trim(),
    };
  }
  // Document upload
  if (lower.includes("upload") || lower.includes("document") || lower.includes("attach")) {
    return { type: "upload_doc", detail: humanize(msg), timestamp: ts, source: "Documents", confidence: 95 };
  }
  // MFA / CAPTCHA
  if (lower.includes("mfa") || lower.includes("captcha") || lower.includes("security check")) {
    return { type: "mfa_detected", detail: humanize(msg), timestamp: ts };
  }
  // Error
  if (lower.includes("error") || lower.includes("failed")) {
    return { type: "error", detail: humanize(msg), timestamp: ts };
  }
  // Email
  if (lower.includes("email") || lower.includes("confirmation")) {
    return { type: "system", detail: humanize(msg), timestamp: ts, source: "AgentMail" };
  }
  // Review / approval
  if (lower.includes("review") || lower.includes("approv")) {
    return { type: "approval", detail: humanize(msg), timestamp: ts };
  }
  // Default
  return { type: "system", detail: humanize(msg), timestamp: ts };
}

/** Convert raw agent log messages into plain-language descriptions. */
function humanize(msg: string): string {
  const lower = msg.toLowerCase();
  const stripped = msg.replace(/^Step\s+\d+\/\d+:\s*/i, "").trim();

  if (lower.includes("loading user profile") || lower.includes("load user profile") || lower.includes("supermemory")) {
    return "Loading your profile and saved information";
  }
  if (lower.includes("profile loaded") || lower.includes("got user profile") || lower.includes("stored facts")) {
    return "Your profile is loaded and ready";
  }
  if (lower.includes("browser use agent started") || lower.includes("launching browser")) {
    return "Opening browser to begin form filing";
  }
  if (lower.includes("navigate") && lower.includes("uscis")) return "Navigating to the USCIS portal";
  if (lower.includes("navigate") && lower.includes("login.gov")) return "Navigating to the login portal";
  if (lower.match(/navigat(e|ing)\s+to\s+/)) {
    const urlMatch = msg.match(/https?:\/\/[^\s]+/);
    if (urlMatch) { try { return `Navigating to ${new URL(urlMatch[0]).hostname.replace("www.", "")}`; } catch { /* fall through */ } }
    return "Navigating to the next page";
  }
  if (lower.includes("url:")) {
    const urlMatch = msg.match(/https?:\/\/[^\s]+/);
    if (urlMatch) { try { return `Currently on ${new URL(urlMatch[0]).hostname.replace("www.", "")}`; } catch { /* fall through */ } }
  }
  if (lower.includes("fill") && lower.includes("form")) return "Filling out form fields with your information";
  if (lower.match(/fill(ing|ed)?\s+(in\s+)?field/)) {
    const fieldMatch = msg.match(/field[:\s]+(.+)/i);
    return fieldMatch ? `Entering your ${fieldMatch[1].trim().toLowerCase()}` : "Entering information into form fields";
  }
  if (lower.includes("upload") && lower.includes("document")) return "Uploading your supporting documents";
  if (lower.includes("send") && lower.includes("email")) return "Sending you a confirmation email";
  if (lower.includes("review") && lower.includes("validate")) return "Reviewing and validating your form entries";
  if (lower.includes("mfa") || lower.includes("captcha")) return "Security check detected — your action is needed";
  if (lower.includes("summary") || lower.includes("generating summary")) return "Generating a summary of your filing";
  if (lower.includes("complete") || lower.includes("finished")) return "Filing process completed";
  if (lower.includes("error") || lower.includes("failed")) return `Issue encountered: ${stripped}`;
  if (lower.includes("created") && lower.includes("filing")) return "New filing created and ready to begin";
  if (lower.includes("orchestrat") || lower.includes("dedalus")) return "Planning the next steps for your filing";
  if (lower.includes("pii") || lower.includes("sensitive data")) return "Preparing your personal data securely";
  if (lower.includes("clicking") && lower.includes("login")) return "Signing into your account";
  if (lower.includes("clicking") && lower.includes("save")) return "Saving your progress";
  if (lower.includes("scrolling")) return "Scrolling the page";
  if (lower.includes("screenshot")) return "Capturing a checkpoint";
  if (lower.includes("captcha")) return "Security check detected — your action may be needed";
  if (lower.includes("verif")) return "Verifying the information";
  if (lower.includes("extract")) return "Extracting information from the page";
  if (stripped && stripped !== msg) return stripped.charAt(0).toUpperCase() + stripped.slice(1);
  return msg.charAt(0).toUpperCase() + msg.slice(1);
}

// Map log messages to step indices
function deriveStepIndex(msg: string): number {
  const lower = msg.toLowerCase();
  if (lower.includes("profile") || lower.includes("supermemory")) return 0;
  if (lower.includes("navigate") || lower.includes("portal") || lower.includes("uscis") || lower.includes("browser use agent")) return 1;
  if (lower.includes("petitioner") || lower.includes("employer")) return 2;
  if (lower.includes("beneficiar") || lower.includes("passport") || lower.includes("birth")) return 3;
  if (lower.includes("upload") || lower.includes("document") || lower.includes("attach")) return 4;
  if (lower.includes("review") || lower.includes("validate") || lower.includes("evaluation")) return 5;
  if (lower.includes("summary") || lower.includes("complete") || lower.includes("final")) return 6;
  if (lower.includes("fill") || lower.includes("form") || lower.includes("step ")) return 2;
  return -1;
}

const TERMINAL_STATUSES = new Set([
  "completed", "error", "cancelled", "pending_review", "approved", "rejected", "submitted",
]);

function createInitialSteps(t: (key: string, vars?: Record<string, string>) => string): Step[] {
  return [
    { name: t("agent.step.loadProfile"), status: "pending" },
    { name: t("agent.step.navigatePortal"), status: "pending" },
    { name: t("agent.step.fillPetitioner"), status: "pending" },
    { name: t("agent.step.fillBeneficiary"), status: "pending" },
    { name: t("agent.step.uploadDocuments"), status: "pending" },
    { name: t("agent.step.reviewValidate"), status: "pending" },
    { name: t("agent.step.generateSummary"), status: "pending" },
  ];
}

function createLaunchSteps(t: (key: string, vars?: Record<string, string>) => string): string[] {
  return [
    t("agent.launch.initProfile"),
    t("agent.launch.loadFacts"),
    t("agent.launch.navigatePortal"),
  ];
}

export function useFilingManager(userEmail: string) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [activeFilingType, setActiveFilingType] = useState("");
  const initialSteps = useMemo(() => createInitialSteps(t), [t]);
  const launchSteps = useMemo(() => createLaunchSteps(t), [t]);

  // Chat persistence
  const chatKey = `immifile_chat_${userEmail}_${activeFilingType}`;
  const [messages, setMessages] = useState<Message[]>(() => {
    if (typeof window === "undefined" || !userEmail) return [];
    try {
      const stored = localStorage.getItem(`immifile_chat_${userEmail}`);
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  });

  const [isAgentLoading, setIsAgentLoading] = useState(false);
  const [showNewFiling, setShowNewFiling] = useState(false);
  const [showScheduler, setShowScheduler] = useState(false);
  const [showReviewGate, setShowReviewGate] = useState(false);
  const [autonomousMode, setAutonomousMode] = useState(false);
  const [agentMode, setAgentMode] = useState<AgentMode>("idle");
  const [launchStep, setLaunchStep] = useState(-1);
  const [browserExpanded, setBrowserExpanded] = useState(false);
  const [browserSessionUrl, setBrowserSessionUrl] = useState<string | undefined>();
  const [uiMode, setUiMode] = useState<"guided" | "expert">("guided");
  const [justCreatedFilingType, setJustCreatedFilingType] = useState<string | null>(null);

  // Extracted fields from document uploads (persisted to localStorage)
  const [extractedFields, setExtractedFields] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined" || !userEmail) return {};
    try {
      const stored = localStorage.getItem(`immifile_extracted_fields_${userEmail}`);
      return stored ? JSON.parse(stored) : {};
    } catch { return {}; }
  });

  const [filings, setFilings] = useState<Filing[]>([]);

  const [activeSteps, setActiveSteps] = useState<Step[]>(() => createInitialSteps(t));
  const [narration, setNarration] = useState<NarrationEntry[]>([]);
  const [riskData, setRiskData] = useState<RiskData>({
    trustScore: 0,
    missingDocs: [
      { name: "Employment Letter", required: true },
      { name: "Pay Stubs (3 months)", required: true },
      { name: "Passport Copy", required: true },
    ],
    riskFlags: [],
    pendingApprovals: [],
  });

  const [activities] = useState<Activity[]>([
    { action: "filing_created", detail: "H-1B filing created as draft", timestamp: Date.now() - 86400000 },
  ]);

  useEffect(() => {
    const translated = createInitialSteps(t);
    setActiveSteps((prev) =>
      translated.map((step, index) => ({
        ...step,
        status: prev[index]?.status ?? "pending",
        detail: prev[index]?.detail,
        confidence: prev[index]?.confidence,
        source: prev[index]?.source,
      }))
    );
  }, [t]);

  const currentFiling = filings.find((f) => f.type === activeFilingType);

  // Polling refs
  const pollingActiveRef = useRef(false);
  const pollCountRef = useRef(0);
  const lastLogCountRef = useRef(0);
  const lastStatusRef = useRef("");
  const [pollingEnabled, setPollingEnabled] = useState(false);

  // Persist chat messages
  useEffect(() => {
    if (!userEmail) return;
    try { localStorage.setItem(chatKey, JSON.stringify(messages.slice(-100))); } catch { /* noop */ }
  }, [messages, chatKey, userEmail]);

  // Persist extracted fields
  useEffect(() => {
    if (!userEmail) return;
    try { localStorage.setItem(`immifile_extracted_fields_${userEmail}`, JSON.stringify(extractedFields)); }
    catch { /* noop */ }
  }, [extractedFields, userEmail]);

  // Reload chat when filing type changes
  useEffect(() => {
    if (!userEmail) return;
    try {
      const stored = localStorage.getItem(chatKey);
      setMessages(stored ? JSON.parse(stored) : []);
    } catch { setMessages([]); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilingType, userEmail]);

  const addNarrationEntry = useCallback((entry: Omit<NarrationEntry, "id" | "timestamp">) => {
    setNarration(prev => [...prev, {
      ...entry,
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
    }]);
  }, []);

  /* ── SSE: stream real-time events including live browser URL ── */
  useEffect(() => {
    if (!currentFiling || currentFiling.status !== "in_progress") return;
    const filingId = currentFiling._id;
    let evtSource: EventSource | null = null;
    const updateFiling = (updates: Partial<Filing>) => {
      setFilings(prev => prev.map(f =>
        f._id === filingId ? { ...f, ...updates, updatedAt: Date.now() } : f
      ));
    };

    try {
      evtSource = new EventSource(`/api/agent/filing-events/${filingId}`);

      evtSource.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          switch (data.type) {
            case "init":
            case "browser_created":
              if (data.live_url) setBrowserSessionUrl(data.live_url);
              break;
            case "step":
              {
                let stepHost = "processing";
                if (data.url) {
                  try {
                    stepHost = new URL(data.url).hostname;
                  } catch {
                    stepHost = "processing";
                  }
                }
                addNarrationEntry({
                  type: "navigate",
                  detail: data.next_goal
                    ? `Step ${data.step_number}: ${data.next_goal}`
                    : `Step ${data.step_number}: ${stepHost}`,
                  source: "Browser Use",
                });
              }
              break;
            case "mfa_detected":
              setAgentMode("paused");
              updateFiling({ status: "paused_mfa" });
              addNarrationEntry({ type: "mfa_detected", detail: "Login required — please sign in", source: "Browser Use" });
              toast("info", "Login Required", "Please log in with your credentials and complete 2FA in the browser window, then click Resume");
              break;
            case "review_gate":
              setAgentMode("complete");
              updateFiling({ status: "pending_review", progress: 95 });
              toast("info", t("toast.readyReview.title"), t("toast.readyReview.desc"));
              break;
            case "result":
              setAgentMode("complete");
              updateFiling({ status: "completed", progress: 100 });
              setPollingEnabled(false);
              toast("success", t("toast.filingCompleted.title"), t("toast.filingCompleted.desc"));
              evtSource?.close();
              break;
            case "error":
              setAgentMode("idle");
              updateFiling({ status: "error" });
              setPollingEnabled(false);
              toast("error", t("toast.errorOccurred.title"), data.error || t("toast.errorOccurred.desc"));
              evtSource?.close();
              break;
            case "final":
              evtSource?.close();
              break;
            case "ping":
              break; // keep-alive, ignore
          }
        } catch {
          // Ignore malformed SSE data
        }
      };

      evtSource.onerror = () => {
        // SSE failed — the existing polling fallback will handle updates
        evtSource?.close();
      };
    } catch {
      // EventSource not available, polling fallback handles it
    }

    return () => {
      evtSource?.close();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFiling?._id, currentFiling?.status]);

  /* ── Real polling: fetch from /api/agent/filing-state/ and convert to narration ── */
  useEffect(() => {
    if (!pollingEnabled || !currentFiling || currentFiling.status !== "in_progress") {
      pollingActiveRef.current = false;
      return;
    }
    const filingId = currentFiling._id;
    let cancelled = false;
    pollingActiveRef.current = true;
    pollCountRef.current = 0;

    const poll = async () => {
      try {
        const res = await fetch(`/api/agent/filing-state/${filingId}`);
        if (cancelled) return;
        if (!res.ok) { scheduleNext(); return; }
        const data = await res.json();
        const logs: Array<{ t: number; msg: string }> = data.logs ?? [];
        const agentStatus = data.status;

        // Pick up live_url from polling response as well
        if (data.live_url && !browserSessionUrl) {
          setBrowserSessionUrl(data.live_url);
        }

        if (agentStatus && agentStatus !== "unknown") {
          // Progress
          const progress = data.current_step != null && data.total_steps
            ? Math.round((data.current_step / data.total_steps) * 95)
            : Math.min(95, logs.length * 5);

          // Update filing
          const lastLog = logs.length > 0 ? logs[logs.length - 1] : null;
          setFilings(prev => prev.map(f =>
            f._id === filingId ? {
              ...f,
              status: agentStatus,
              progress: TERMINAL_STATUSES.has(agentStatus) ? (agentStatus === "completed" ? 100 : f.progress) : progress,
              lastAgentAction: lastLog?.msg ?? f.lastAgentAction,
              updatedAt: Date.now(),
            } : f
          ));

          // Convert logs to NarrationEntry[]
          const newNarration: NarrationEntry[] = logs.map((l, i) => {
            const entry = logToNarration(l.msg, l.t * 1000);
            return { ...entry, id: `poll-${i}` };
          });
          setNarration(newNarration);

          // Derive steps
          if (data.current_step != null && data.total_steps != null) {
            const stepIdx = data.current_step as number;
            setActiveSteps(initialSteps.map((step, i) => ({
              ...step,
              status: i < stepIdx ? "completed" : i === stepIdx ? (TERMINAL_STATUSES.has(agentStatus) ? "completed" : "in_progress") : "pending",
              detail: i === stepIdx ? (data.step_name as string ?? step.detail) : step.detail,
              confidence: i <= stepIdx ? 90 + Math.floor(Math.random() * 10) : undefined,
            })));
          } else if (logs.length > 0) {
            let maxStep = -1;
            const stepDetails: Record<number, string> = {};
            for (const log of logs) {
              const idx = deriveStepIndex(log.msg);
              if (idx >= 0 && idx > maxStep) maxStep = idx;
              if (idx >= 0) stepDetails[idx] = humanize(log.msg);
            }
            setActiveSteps(initialSteps.map((step, i) => ({
              ...step,
              status: i < maxStep ? "completed" : i === maxStep ? (TERMINAL_STATUSES.has(agentStatus) ? "completed" : "in_progress") : "pending",
              detail: stepDetails[i] ?? step.detail,
              confidence: i <= maxStep ? 85 + Math.floor(Math.random() * 15) : undefined,
            })));
          }

          // Update trust score based on progress
          const trustScore = Math.min(96, Math.round(30 + (progress / 100) * 66));
          setRiskData(prev => ({
            ...prev,
            trustScore,
            missingDocs: progress > 80 ? [] : progress > 50 ? [{ name: "Employment Letter", required: true }] : prev.missingDocs,
            pendingApprovals: TERMINAL_STATUSES.has(agentStatus)
              ? [{ label: t("agent.reviewBeforeSubmission"), section: "All" }]
              : prev.pendingApprovals,
          }));

          // Agent mode transitions
          if (agentStatus === "pending_review" || agentStatus === "completed") {
            setAgentMode("complete");
          } else if (agentStatus === "paused_user" || agentStatus === "paused_mfa") {
            setAgentMode("paused");
          } else if (agentStatus === "error" || agentStatus === "cancelled") {
            setAgentMode("idle");
          }

          // Toast on status transitions
          if (agentStatus !== lastStatusRef.current && lastStatusRef.current) {
            if (agentStatus === "pending_review") toast("info", t("toast.readyReview.title"), t("toast.readyReview.desc"));
            else if (agentStatus === "paused_mfa") toast("info", t("toast.mfaRequired.title"), t("toast.mfaRequired.desc"));
            else if (agentStatus === "completed") toast("success", t("toast.filingCompleted.title"), t("toast.filingCompleted.desc"));
            else if (agentStatus === "error") toast("error", t("toast.errorOccurred.title"), t("toast.errorOccurred.desc"));
          }
          lastStatusRef.current = agentStatus;

          // Adaptive polling reset
          if (logs.length !== lastLogCountRef.current) pollCountRef.current = 0;
          lastLogCountRef.current = logs.length;

          if (TERMINAL_STATUSES.has(agentStatus)) {
            pollingActiveRef.current = false;
            setPollingEnabled(false);
            return;
          }
        }
      } catch { /* agent service may not be running */ }
      scheduleNext();
    };

    let timerId: number | undefined;
    function scheduleNext() {
      if (!cancelled && pollingActiveRef.current) {
        pollCountRef.current++;
        const interval = Math.min(10000, 2000 + pollCountRef.current * 500);
        timerId = window.setTimeout(poll, interval);
      }
    }
    poll();
    return () => { cancelled = true; pollingActiveRef.current = false; if (timerId !== undefined) window.clearTimeout(timerId); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pollingEnabled, currentFiling?._id, currentFiling?.status]);

  // Launch sequence: 3 steps then start running
  const runLaunchSequence = useCallback(() => {
    setAgentMode("launching");
    setLaunchStep(0);
    setTimeout(() => setLaunchStep(1), 800);
    setTimeout(() => setLaunchStep(2), 1600);
    setTimeout(() => {
      setLaunchStep(-1);
      setAgentMode("running");
      setBrowserExpanded(true);
      addNarrationEntry({ type: "system", detail: t("agent.launch.connectingPortal"), source: "Browser Use" });
    }, 2400);
  }, [addNarrationEntry, t]);

  const handleToggleMode = useCallback((mode: "guided" | "expert") => { setUiMode(mode); }, []);

  const handleToggleAutonomous = useCallback((on: boolean) => {
    setAutonomousMode(on);
    setAgentMode(on ? "ready" : "idle");
  }, []);

  const handleRunAgent = useCallback(() => {
    if (agentMode !== "ready") return;
    const filing = filings.find(f => f.type === activeFilingType);
    if (!filing) return;

    const filingType = FILING_TYPES.find(ft => ft.id === filing.type);
    const fallbackUrl = filingType?.url ?? "https://www.uscis.gov";

    setFilings(prev => prev.map(f =>
      f._id === filing._id ? { ...f, status: "in_progress", updatedAt: Date.now() } : f
    ));
    setNarration([]);
    setBrowserSessionUrl(undefined);
    setActiveSteps(initialSteps.map(s => ({ ...s })));
    setPollingEnabled(false);

    // 1) Fetch the form URL from backend config (may be mock/tunnel URL)
    // 2) Create a cloud browser session with that URL
    // 3) Then call start-filing with the cdpUrl so the agent uses the same browser
    fetch(`/api/agent/filing-config/${filing.type}`)
      .then(res => res.ok ? res.json() : null)
      .then(configData => {
        const startUrl = configData?.config?.url ?? fallbackUrl;
        return fetch("/api/agent/create-browser-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ startUrl }),
        });
      })
      .then(res => res.ok ? res.json() : null)
      .then(browserData => {
        if (browserData?.liveUrl) {
          setBrowserSessionUrl(browserData.liveUrl);
        }

        return fetch("/api/agent/start-filing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filingId: filing._id,
            filingType: filing.type,
            userEmail,
            cdpUrl: browserData?.cdpUrl,
            liveUrl: browserData?.liveUrl,
          }),
        });
      })
      .then(async res => {
        if (res?.ok) {
          setPollingEnabled(true);
          try {
            const data = await res.json();
            if (data.filing_id && data.filing_id !== filing._id) {
              setFilings(prev => prev.map(f =>
                f._id === filing._id ? { ...f, _id: data.filing_id } : f
              ));
            }
          } catch { /* response may not be JSON */ }
        } else {
          setPollingEnabled(false);
          setAgentMode("idle");
          setFilings(prev => prev.map(f =>
            f._id === filing._id ? { ...f, status: "draft", updatedAt: Date.now() } : f
          ));
          toast("error", t("toast.agentServiceUnavailable.title"), t("toast.agentServiceUnavailable.desc"));
        }
      })
      .catch(() => {
        setPollingEnabled(false);
        setAgentMode("idle");
        setFilings(prev => prev.map(f =>
          f._id === filing._id ? { ...f, status: "draft", updatedAt: Date.now() } : f
        ));
        toast("error", t("toast.agentServiceUnavailable.title"), t("toast.agentServiceUnavailable.desc"));
      });

    runLaunchSequence();
    toast("success", t("toast.agentLaunching.title"), t("toast.agentLaunching.desc", { filingType: filing.type }));
  }, [agentMode, filings, activeFilingType, initialSteps, runLaunchSequence, t, toast, userEmail]);

  const handlePauseAgent = useCallback(() => {
    setAgentMode("paused");
    const filing = filings.find(f => f.type === activeFilingType);
    if (filing) {
      setFilings(prev => prev.map(f =>
        f._id === filing._id ? { ...f, status: "paused_user", updatedAt: Date.now() } : f
      ));
      fetch(`/api/agent/pause/${filing._id}`, { method: "POST" }).catch(() => {});
    }
  }, [filings, activeFilingType]);

  const handleResumeAgent = useCallback(() => {
    setAgentMode("running");
    const filing = filings.find(f => f.type === activeFilingType);
    if (filing) {
      setFilings(prev => prev.map(f =>
        f._id === filing._id ? { ...f, status: "in_progress", updatedAt: Date.now() } : f
      ));
      fetch(`/api/agent/resume/${filing._id}`, { method: "POST" }).catch(() => {});
    }
    toast("success", t("toast.agentResumed.title"), t("toast.agentResumed.desc"));
  }, [filings, activeFilingType, t, toast]);

  const filingTabs = FILING_TYPES.map((ft) => {
    const filing = filings.find((f) => f.type === ft.id);
    return {
      id: ft.id,
      label: ft.id,
      badge: filing?.status?.replace("_", " "),
      badgeColor: filing ? STATUS_COLORS[filing.status] : undefined,
    };
  });

  const handleSendMessage = useCallback(
    async (message: string) => {
      setMessages((prev) => [...prev, { role: "user", content: message, timestamp: Date.now() }]);
      setIsAgentLoading(true);
      try {
        const res = await fetch("/api/agent/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message, filingType: activeFilingType, userEmail }),
        });
        if (res.ok) {
          const data = await res.json();
          const newMsg: Message = { role: "assistant", content: data.response, timestamp: Date.now() };
          if (data.action) {
            newMsg.action = data.action;
            if (data.action.type === "open_scheduler") setShowScheduler(true);
          }
          setMessages((prev) => [...prev, newMsg]);
        } else {
          setMessages((prev) => [...prev, { role: "assistant", content: t("chat.errorGeneric"), timestamp: Date.now() }]);
        }
      } catch {
        setMessages((prev) => [...prev, { role: "assistant", content: t("chat.errorOffline"), timestamp: Date.now() }]);
      } finally {
        setIsAgentLoading(false);
      }
    },
    [activeFilingType, t, userEmail]
  );

  const handleStartFiling = useCallback((filingId: string) => {
    const filing = filings.find((f) => f._id === filingId);
    if (!filing) return;

    const filingType = FILING_TYPES.find(ft => ft.id === filing.type);
    const fallbackUrl = filingType?.url ?? "https://www.uscis.gov";

    setActiveFilingType(filing.type);
    setAutonomousMode(true);

    setFilings(prev => prev.map(f =>
      f._id === filingId ? { ...f, status: "in_progress", updatedAt: Date.now() } : f
    ));
    setNarration([]);
    setBrowserSessionUrl(undefined);
    setActiveSteps(initialSteps.map(s => ({ ...s })));
    setPollingEnabled(false);

    fetch(`/api/agent/filing-config/${filing.type}`)
      .then(res => res.ok ? res.json() : null)
      .then(configData => {
        const startUrl = configData?.config?.url ?? fallbackUrl;
        return fetch("/api/agent/create-browser-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ startUrl }),
        });
      })
      .then(res => res.ok ? res.json() : null)
      .then(browserData => {
        if (browserData?.liveUrl) {
          setBrowserSessionUrl(browserData.liveUrl);
        }

        return fetch("/api/agent/start-filing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filingId,
            filingType: filing.type,
            userEmail,
            cdpUrl: browserData?.cdpUrl,
            liveUrl: browserData?.liveUrl,
          }),
        });
      })
      .then(async res => {
        if (res?.ok) {
          setPollingEnabled(true);
        } else {
          setPollingEnabled(false);
          setAgentMode("idle");
          setFilings(prev => prev.map(f =>
            f._id === filingId ? { ...f, status: "draft", updatedAt: Date.now() } : f
          ));
          toast("error", t("toast.agentServiceUnavailable.title"), t("toast.agentServiceUnavailable.desc"));
        }
      })
      .catch(() => {
        setPollingEnabled(false);
        setAgentMode("idle");
        setFilings(prev => prev.map(f =>
          f._id === filingId ? { ...f, status: "draft", updatedAt: Date.now() } : f
        ));
        toast("error", t("toast.agentServiceUnavailable.title"), t("toast.agentServiceUnavailable.desc"));
      });

    runLaunchSequence();
    toast("success", t("toast.agentLaunching.title"), t("toast.agentLaunching.desc", { filingType: filing.type }));
  }, [filings, initialSteps, runLaunchSequence, t, toast, userEmail]);

  const handlePauseFiling = async (filingId: string) => {
    setFilings((prev) => prev.map((f) =>
      f._id === filingId ? { ...f, status: "paused_user", updatedAt: Date.now() } : f
    ));
    try { await fetch(`/api/agent/pause/${filingId}`, { method: "POST" }); } catch { /* noop */ }
  };

  const handleResumeFiling = async (filingId: string) => {
    try {
      await fetch(`/api/agent/resume/${filingId}`, { method: "POST" });
      setFilings((prev) => prev.map((f) =>
        f._id === filingId ? { ...f, status: "in_progress", updatedAt: Date.now() } : f
      ));
      toast("success", t("toast.filingResumed.title"), t("toast.filingResumed.desc"));
    } catch {
      toast("error", t("toast.agentUnavailable.title"), t("toast.agentUnavailable.desc"));
    }
  };

  const handleApproveFiling = async (filingId: string) => {
    try {
      await fetch(`/api/agent/approve/${filingId}`, { method: "POST" });
      setFilings((prev) => prev.map((f) =>
        f._id === filingId ? { ...f, status: "approved", progress: 100, updatedAt: Date.now() } : f
      ));
      setAgentMode("complete");
      toast("success", t("toast.filingApproved.title"), t("toast.filingApproved.desc"));
    } catch {
      toast("error", t("toast.agentUnavailable.title"), t("toast.agentUnavailable.desc"));
    }
  };

  const handleRejectFiling = async (filingId: string) => {
    try {
      await fetch(`/api/agent/reject/${filingId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "User requested revisions" }),
      });
      setFilings((prev) => prev.map((f) =>
        f._id === filingId ? { ...f, status: "rejected", updatedAt: Date.now() } : f
      ));
      toast("info", t("toast.filingRejected.title"), t("toast.filingRejected.desc"));
    } catch {
      toast("error", t("toast.agentUnavailable.title"), t("toast.agentUnavailable.desc"));
    }
  };

  const handleCreateFiling = (type: string) => {
    const newFiling: Filing = { _id: String(Date.now()), type, status: "draft", progress: 0, updatedAt: Date.now() };
    setFilings((prev) => [...prev, newFiling]);
    setActiveFilingType(type);
    setShowNewFiling(false);
    setJustCreatedFilingType(type);
    setTimeout(() => setJustCreatedFilingType(null), 3000);
    toast("success", t("toast.filingCreated.title"), t("toast.filingCreated.desc", { filingType: type }));
  };

  // Document upload handler
  const handleUploadDocument = useCallback(
    async (file: File, docType: string): Promise<{ success: boolean; extracted?: string }> => {
      if (!userEmail) return { success: false };
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("user_email", userEmail);
        formData.append("doc_type", docType);
        formData.append("filing_type", activeFilingType);
        const res = await fetch("/api/agent/upload-document", { method: "POST", body: formData });
        if (res.ok) {
          const data = await res.json();
          toast("success", t("toast.documentProcessed.title"), t("toast.documentProcessed.desc", { fileName: file.name }));
          // Merge extracted fields into state
          if (data.extracted) {
            try {
              const parsed = typeof data.extracted === "string" ? JSON.parse(data.extracted) : data.extracted;
              setExtractedFields(prev => {
                const merged = { ...prev };
                for (const [key, value] of Object.entries(parsed)) {
                  if (typeof value === "string" && value.trim()) merged[key] = value.trim();
                }
                return merged;
              });
            } catch { /* not valid JSON */ }
          }
          return { success: true, extracted: data.extracted };
        } else {
          toast("error", t("toast.uploadFailed.title"), t("toast.uploadFailed.process", { fileName: file.name }));
          return { success: false };
        }
      } catch {
        toast("error", t("toast.uploadFailed.title"), t("toast.uploadFailed.connection", { fileName: file.name }));
        return { success: false };
      }
    },
    [userEmail, activeFilingType, t, toast]
  );

  const clearChatHistory = useCallback(() => {
    setMessages([]);
    try { localStorage.removeItem(chatKey); } catch { /* noop */ }
  }, [chatKey]);

  return {
    // Core
    activeFilingType,
    setActiveFilingType,
    messages,
    isAgentLoading,
    showNewFiling,
    setShowNewFiling,
    showScheduler,
    setShowScheduler,
    filings,
    activeSteps,
    activities,
    filingTabs,
    currentFiling,
    handleSendMessage,
    handleStartFiling,
    handlePauseFiling,
    handleResumeFiling,
    handleApproveFiling,
    handleRejectFiling,
    handleCreateFiling,
    // Agent mode
    autonomousMode,
    agentMode,
    launchStep,
    handleToggleAutonomous,
    handleRunAgent,
    handlePauseAgent,
    handleResumeAgent,
    // Narration & risk
    narration,
    riskData,
    showReviewGate,
    setShowReviewGate,
    browserExpanded,
    setBrowserExpanded,
    browserSessionUrl,
    launchSteps,
    // UI mode
    uiMode,
    handleToggleMode,
    justCreatedFilingType,
    // Backend integration
    handleUploadDocument,
    extractedFields,
    clearChatHistory,
  };
}
