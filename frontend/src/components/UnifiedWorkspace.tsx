"use client";

import { FilingCard } from "./FilingCard";
import { BrowserReplay } from "./BrowserReplay";
import { ChatPanel } from "./ChatPanel";
import { DocumentPanel } from "./DocumentPanel";
import { Plus } from "lucide-react";
import type { Filing, AgentMode, Message } from "@/lib/hooks/useFilingManager";

interface UnifiedWorkspaceProps {
  currentFiling?: Filing;
  agentMode: AgentMode;
  uiMode: "guided" | "expert";
  onStartFiling: (id: string) => void;
  onPauseFiling: (id: string) => void;
  onReviewFiling: (id: string) => void;
  onResumeFiling: (id: string) => void;
  onApproveFiling: (id: string) => void;
  onRejectFiling: (id: string) => void;
  onNewFiling: () => void;

  missingDocs: { name: string; required: boolean }[];
  pendingApprovals: { label: string; section?: string }[];
  onOpenReview: () => void;

  browserSessionUrl?: string;

  userName: string;
  userEmail: string;
  isLoggedIn: boolean;
  messages: Message[];
  isLoading: boolean;
  onSendMessage: (msg: string) => void;
  onLogin: (data: { name: string; email: string; language: string }) => void;
  onLogout: () => void;
  onOpenProfile?: () => void;
  onRequestAuth?: () => void;
}

export function UnifiedWorkspace({
  currentFiling,
  agentMode,
  onStartFiling,
  onPauseFiling,
  onReviewFiling,
  onResumeFiling,
  onApproveFiling,
  onRejectFiling,
  onNewFiling,
  missingDocs,
  pendingApprovals,
  onOpenReview,
  browserSessionUrl,
  userName,
  userEmail,
  isLoggedIn,
  messages,
  isLoading,
  onSendMessage,
  onLogin,
  onLogout,
  onOpenProfile,
  onRequestAuth,
}: UnifiedWorkspaceProps) {
  const isActive = agentMode === "running" || agentMode === "launching";

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--surface-bg)]">
      <div className="p-5 space-y-5 max-w-[1400px] mx-auto">

        {/* Row 1: Filing Status (full width, compact) */}
        <div className="rounded-xl overflow-hidden shadow-sm bg-white border border-gray-200">
          <div className="p-4">
            {currentFiling ? (
              <FilingCard
                filing={currentFiling}
                onStart={onStartFiling}
                onPause={onPauseFiling}
                onReview={onReviewFiling}
                onResume={onResumeFiling}
                onApprove={onApproveFiling}
                onReject={onRejectFiling}
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-8 gap-3">
                <p className="text-sm text-gray-500">No active filing yet</p>
                <button
                  onClick={onNewFiling}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-500 hover:bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  Create your first filing
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Browser (hero) + Documents (sidebar) */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div className="lg:col-span-3 rounded-xl shadow-sm overflow-hidden [&>div]:border-none [&>div]:rounded-none">
            <BrowserReplay
              isActive={isActive}
              browserSessionUrl={browserSessionUrl}
            />
          </div>

          <div className="lg:col-span-2 rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm">
            <div className="h-full max-h-[500px] overflow-y-auto [&_aside]:w-full [&_aside]:border-none [&_aside]:border-l-0">
              <DocumentPanel
                missingDocs={missingDocs}
                pendingApprovals={pendingApprovals}
                agentMode={agentMode}
                onOpenReview={onOpenReview}
                filingType={currentFiling?.type}
              />
            </div>
          </div>
        </div>

        {/* Row 3: Chat (full width) */}
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm">
          <div className="h-[380px] [&_aside]:w-full [&_aside]:border-none [&_aside]:h-full">
            <ChatPanel
              userName={userName}
              userEmail={userEmail}
              isLoggedIn={isLoggedIn}
              messages={messages}
              isLoading={isLoading}
              onSendMessage={onSendMessage}
              onLogin={onLogin}
              onLogout={onLogout}
              onOpenProfile={onOpenProfile}
              onRequestAuth={onRequestAuth}
            />
          </div>
        </div>

      </div>
    </div>
  );
}
