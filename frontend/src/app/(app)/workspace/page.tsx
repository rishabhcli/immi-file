"use client";

import { useEffect, useCallback } from "react";
import {
  Monitor,
  X,
  Maximize2,
  Check,
  Loader2,
  FilePlus,
  Plus,
  Pause,
  Play,
} from "lucide-react";
import { FilingCard } from "@/components/FilingCard";
import { DocumentPanel } from "@/components/DocumentPanel";
import { BrowserReplay } from "@/components/BrowserReplay";
import { ChatPanel } from "@/components/ChatPanel";
import { useApp } from "@/lib/context/AppContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { cn } from "@/lib/utils";

export default function WorkspacePage() {
  const { t } = useLanguage();
  const {
    user,
    handleLogin,
    handleLogout,
    setShowProfile,
    setShowLogin,
    requireAuth,
    fm,
  } = useApp();

  const displayName = user?.name ?? t("workspace.guest");
  const displayEmail = user?.email ?? "";
  const isActive = fm.agentMode === "running" || fm.agentMode === "launching";

  const closeFocus = useCallback(() => {
    fm.setBrowserExpanded(false);
  }, [fm]);

  useEffect(() => {
    if (!fm.browserExpanded) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeFocus();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [fm.browserExpanded, closeFocus]);

  // Progress timeline
  const completedCount = fm.activeSteps.filter((s) => s.status === "completed").length;
  const currentStepIndex = fm.activeSteps.findIndex((s) => s.status === "in_progress");
  const progressPct =
    fm.activeSteps.length > 0
      ? Math.round((completedCount / fm.activeSteps.length) * 100)
      : 0;

  const HorizontalTimeline = fm.currentFiling && fm.activeSteps.length > 0 && (
    <div className="rounded-xl border border-slate-100 bg-white shadow-sm p-4 animate-fade-in">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Filing Progress
        </h3>
        <span className="text-xs font-semibold text-slate-500 tabular-nums">{progressPct}%</span>
      </div>
      <div className="flex items-center">
        {fm.activeSteps.map((step, i) => {
          const isCompleted = step.status === "completed";
          const isInProgress = step.status === "in_progress";
          const isFailed = step.status === "failed";
          return (
            <div key={i} className="flex items-center flex-1 last:flex-initial">
              <div
                className={cn(
                  "h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all duration-300",
                  isCompleted && "bg-emerald-500 border-emerald-500 text-white",
                  isInProgress && "bg-white border-brand-400 text-brand-600 shadow-md shadow-brand-200/50",
                  isFailed && "bg-red-50 border-red-400 text-red-600",
                  !isCompleted && !isInProgress && !isFailed && "bg-white border-slate-200 text-slate-400"
                )}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4" />
                ) : isInProgress ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  i + 1
                )}
              </div>
              {i < fm.activeSteps.length - 1 && (
                <div className="flex-1 h-0.5 mx-1">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      isCompleted ? "bg-emerald-300" : "bg-slate-200"
                    )}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {currentStepIndex >= 0 && (
        <p className="text-xs text-slate-500 mt-2.5 text-center">
          Step {currentStepIndex + 1} of {fm.activeSteps.length}
          <span className="text-slate-400"> &mdash; {fm.activeSteps[currentStepIndex].name}</span>
        </p>
      )}
    </div>
  );

  // Status pill (reused in both states)
  const StatusPill = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold",
        isActive
          ? "bg-green-50 text-green-700 border border-green-200"
          : fm.agentMode === "paused"
          ? "bg-amber-50 text-amber-700 border border-amber-200"
          : "bg-slate-100 text-slate-500 border border-slate-200"
      )}
    >
      {isActive && <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />}
      {isActive ? "Running" : fm.agentMode === "paused" ? "Paused" : "Idle"}
    </span>
  );

  const chatPanelProps = {
    userName: displayName,
    userEmail: displayEmail,
    isLoggedIn: !!user,
    messages: fm.messages,
    isLoading: fm.isAgentLoading,
    onSendMessage: requireAuth(fm.handleSendMessage),
    onLogin: handleLogin,
    onLogout: handleLogout,
    onOpenProfile: user ? () => setShowProfile(true) : undefined,
    onRequestAuth: () => setShowLogin(true),
  };

  return (
    <>
      {/* ── State B: Expanded — Browser 75% | Chat 25%, full viewport ── */}
      {fm.browserExpanded && (
        <div className="fixed inset-0 z-50 flex bg-white">
          {/* Browser — 75% */}
          <div className="flex flex-col border-r border-slate-200" style={{ flex: 3 }}>
            {/* Header bar */}
            <div className="flex items-center justify-between gap-3 px-5 h-12 bg-slate-900 flex-shrink-0">
              <div className="flex items-center gap-3">
                <Monitor className="h-4 w-4 text-slate-400" />
                <span className="text-sm font-semibold text-white/90">
                  {fm.currentFiling
                    ? `${fm.currentFiling.type} — USCIS.gov`
                    : "Live Browser View"}
                </span>
                {StatusPill}
              </div>
              <div className="flex items-center gap-2">
                {fm.currentFiling && (
                  <button
                    onClick={() =>
                      fm.agentMode === "paused"
                        ? fm.handleResumeFiling(fm.currentFiling!.id)
                        : fm.handlePauseFiling(fm.currentFiling!.id)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium text-white transition-colors"
                  >
                    {fm.agentMode === "paused" ? (
                      <><Play className="h-3.5 w-3.5" /> Resume</>
                    ) : (
                      <><Pause className="h-3.5 w-3.5" /> Pause</>
                    )}
                  </button>
                )}
                <button
                  onClick={closeFocus}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium text-white transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                  Exit
                </button>
              </div>
            </div>
            {/* Browser content */}
            <div className="flex-1 overflow-hidden">
              <BrowserReplay isActive={isActive} browserSessionUrl={fm.browserSessionUrl} />
            </div>
          </div>

          {/* Chat — 25% */}
          <div className="flex flex-col bg-white" style={{ flex: 1, minWidth: 280 }}>
            <div className="h-full [&_aside]:w-full [&_aside]:border-none [&_aside]:h-full">
              <ChatPanel {...chatPanelProps} />
            </div>
          </div>
        </div>
      )}

      {/* ── State A: Normal Workspace ── */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-6 py-6 space-y-5">
          {HorizontalTimeline}

          {/*
            Outer grid:
              col 1 — Left workspace (flex-1)
              col 2 — AI Chat rail  (~280-300px, full height)
          */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(380px,420px)] gap-5 items-stretch">

            {/* ── Left Workspace ── */}
            <div className="flex flex-col gap-5 lg:h-[calc(100vh-7rem)]">

              {/* Top row: 3 individual cards */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                {/* Card 1 — Start a new filing / Filing card */}
                <div className="rounded-xl border border-slate-100 bg-white shadow-sm p-5 flex flex-col min-h-[160px]">
                  {fm.currentFiling ? (
                    <FilingCard
                      filing={fm.currentFiling}
                      onStart={(id) => fm.handleStartFiling(id)}
                      onPause={(id) => fm.handlePauseFiling(id)}
                      onReview={() => fm.setShowReviewGate(true)}
                      onResume={(id) => fm.handleResumeFiling(id)}
                      onApprove={(id) => {
                        fm.handleApproveFiling(id);
                        fm.setShowReviewGate(false);
                      }}
                      onReject={(id) => {
                        fm.handleRejectFiling(id);
                        fm.setShowReviewGate(false);
                      }}
                    />
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-brand-50 flex items-center justify-center">
                        <FilePlus className="h-5 w-5 text-brand-500" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          Start a new filing
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          No active filing yet
                        </p>
                      </div>
                      <button
                        onClick={requireAuth(() => fm.setShowNewFiling(true))}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 shadow-sm transition-all duration-200"
                      >
                        <Plus className="h-3.5 w-3.5" /> New Filing
                      </button>
                      {fm.filings.length > 0 && (
                        <a
                          href="/filings"
                          className="text-xs text-slate-400 hover:text-brand-600 transition-colors"
                        >
                          See previous →
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {/* Card 2+3 — DocumentPanel spans the remaining 2 cols */}
                <div className="lg:col-span-2 rounded-xl border border-slate-100 bg-white shadow-sm overflow-hidden min-h-[160px]">
                  <div className="h-full [&_aside]:w-full [&_aside]:border-none [&_aside]:border-l-0 [&_aside]:h-full">
                    <DocumentPanel
                      missingDocs={fm.riskData.missingDocs}
                      pendingApprovals={fm.riskData.pendingApprovals}
                      agentMode={fm.agentMode}
                      onOpenReview={requireAuth(() => fm.setShowReviewGate(true))}
                      filingType={fm.currentFiling?.type}
                      onUpload={fm.handleUploadDocument}
                    />
                  </div>
                </div>
              </div>

              {/* Login-pause banner — shown when agent is waiting for user to log in */}
              {fm.agentMode === "paused" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 flex items-start gap-4 flex-shrink-0">
                  <div className="h-9 w-9 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-lg">🔐</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-amber-900">
                      Action needed — please log in
                    </p>
                    <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
                      The agent has reached a login page and is waiting for you. Enter your
                      credentials in the browser above, then the agent will continue automatically.
                      Your password is never seen or stored by the AI.
                    </p>
                  </div>
                  {fm.currentFiling && (
                    <button
                      onClick={() => fm.handleResumeFiling(fm.currentFiling!.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors flex-shrink-0"
                    >
                      <Play className="h-3.5 w-3.5" /> Resume
                    </button>
                  )}
                </div>
              )}

              {/* Bottom — Live Browser View (large) */}
              <div className="flex-1 min-h-0 rounded-xl border border-slate-100 bg-white shadow-sm overflow-hidden flex flex-col">
                {/* Browser header */}
                <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-slate-100 bg-slate-50/60 flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <Monitor className="h-4 w-4 text-slate-400" />
                    <span className="text-sm font-semibold text-slate-900">
                      Live Browser View
                    </span>
                    {StatusPill}
                  </div>
                  <button
                    onClick={() => fm.setBrowserExpanded(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-brand-600 font-medium transition-colors rounded-lg px-2 py-1.5 hover:bg-slate-100"
                    title="Expand to focus mode"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Expand</span>
                  </button>
                </div>
                {/* Browser body */}
                <div
                  className={cn(
                    "flex-1 min-h-0",
                    isActive && fm.browserSessionUrl && "border-t-2 border-t-brand-200"
                  )}
                >
                  <BrowserReplay
                    isActive={isActive}
                    browserSessionUrl={fm.browserSessionUrl}
                    onExpand={() => fm.setBrowserExpanded(true)}
                  />
                </div>
              </div>
            </div>

            {/* ── AI Chat Rail — full height, sticky ── */}
            <div className="hidden lg:block">
              <div className="sticky top-6 rounded-xl border border-slate-100 bg-white shadow-sm overflow-hidden h-[calc(100vh-7rem)]">
                <div className="h-full [&_aside]:w-full [&_aside]:border-none [&_aside]:h-full">
                  <ChatPanel {...chatPanelProps} />
                </div>
              </div>
            </div>
          </div>

          {/* Mobile: Chat stacked below */}
          <div className="lg:hidden">
            <div className="rounded-xl border border-slate-100 bg-white shadow-sm overflow-hidden">
              <div className="h-[360px] [&_aside]:w-full [&_aside]:border-none [&_aside]:h-full">
                <ChatPanel {...chatPanelProps} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
