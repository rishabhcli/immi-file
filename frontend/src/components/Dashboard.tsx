"use client";

import { useState, useCallback } from "react";
import { FilingTabs } from "./FilingTabs";
import { FilingCard } from "./FilingCard";
import { ProgressTracker } from "./ProgressTracker";
import { ActivityFeed } from "./ActivityFeed";
import { AgentChat } from "./AgentChat";
import { BrowserReplay } from "./BrowserReplay";
import { DocumentUpload } from "./DocumentUpload";
import { FILING_TYPES, STATUS_COLORS } from "@/lib/utils";
import {
  Plus,
  FileText,
  Upload,
  MessageSquare,
  Monitor,
  LogOut,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

interface Filing {
  _id: string;
  type: string;
  status: string;
  progress: number;
  lastAgentAction?: string;
  updatedAt: number;
}

interface Step {
  name: string;
  status: "pending" | "in_progress" | "completed" | "failed";
  detail?: string;
}

interface Activity {
  action: string;
  detail: string;
  timestamp: number;
}

interface DashboardProps {
  userName: string;
  userEmail: string;
  onLogout: () => void;
}

type ViewTab = "filings" | "documents" | "chat" | "browser";

export function Dashboard({ userName, userEmail, onLogout }: DashboardProps) {
  const { t } = useLanguage();
  const [activeFilingType, setActiveFilingType] = useState("H-1B");
  const [activeView, setActiveView] = useState<ViewTab>("filings");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isAgentLoading, setIsAgentLoading] = useState(false);
  const [showNewFiling, setShowNewFiling] = useState(false);

  // Demo data - in production this comes from Convex
  const [filings, setFilings] = useState<Filing[]>([
    {
      _id: "1",
      type: "H-1B",
      status: "in_progress",
      progress: 45,
      lastAgentAction: "Filling employer information on I-129",
      updatedAt: Date.now() - 300000,
    },
    {
      _id: "2",
      type: "H-4",
      status: "draft",
      progress: 0,
      updatedAt: Date.now() - 86400000,
    },
  ]);

  const [activeSteps] = useState<Step[]>([
    { name: "Load user profile from Supermemory", status: "completed", detail: "Retrieved 47 stored facts" },
    { name: "Navigate to USCIS portal", status: "completed", detail: "Opened uscis.gov/i-129" },
    { name: "Fill petitioner information", status: "completed", detail: "Company name, EIN, address" },
    { name: "Fill beneficiary information", status: "in_progress", detail: "Processing passport data..." },
    { name: "Upload supporting documents", status: "pending" },
    { name: "Review and validate all fields", status: "pending" },
    { name: "Generate submission summary", status: "pending" },
  ]);

  const [activities] = useState<Activity[]>([
    { action: "agent_action", detail: "Agent navigated to USCIS I-129 form portal", timestamp: Date.now() - 120000 },
    { action: "form_filled", detail: "Filled employer name: Acme Corp", timestamp: Date.now() - 100000 },
    { action: "form_filled", detail: "Filled EIN from stored profile", timestamp: Date.now() - 80000 },
    { action: "browser_navigation", detail: "Scrolled to beneficiary section", timestamp: Date.now() - 60000 },
    { action: "agent_action", detail: "Querying Supermemory for passport details", timestamp: Date.now() - 30000 },
    { action: "filing_created", detail: "H-4 filing created as draft", timestamp: Date.now() - 86400000 },
  ]);

  const filingTabs = FILING_TYPES.map((ft) => {
    const filing = filings.find((f) => f.type === ft.id);
    return {
      id: ft.id,
      label: ft.id,
      badge: filing?.status?.replace("_", " "),
      badgeColor: filing ? STATUS_COLORS[filing.status] : undefined,
    };
  });

  const currentFiling = filings.find((f) => f.type === activeFilingType);

  const handleSendMessage = useCallback(
    async (message: string) => {
      setMessages((prev) => [
        ...prev,
        { role: "user", content: message, timestamp: Date.now() },
      ]);
      setIsAgentLoading(true);

      try {
        const res = await fetch("/api/agent/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            filingType: activeFilingType,
            userEmail,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: data.response,
              timestamp: Date.now(),
            },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content:
                "I encountered an error. Please try again or check that the agent service is running.",
              timestamp: Date.now(),
            },
          ]);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              "Unable to reach the agent service. Make sure the Python agent is running on port 8000.",
            timestamp: Date.now(),
          },
        ]);
      } finally {
        setIsAgentLoading(false);
      }
    },
    [activeFilingType, userEmail]
  );

  const handleStartFiling = async (filingId: string) => {
    setFilings((prev) =>
      prev.map((f) =>
        f._id === filingId
          ? { ...f, status: "in_progress", updatedAt: Date.now() }
          : f
      )
    );

    try {
      await fetch("/api/agent/start-filing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filingId,
          filingType: filings.find((f) => f._id === filingId)?.type,
          userEmail,
        }),
      });
    } catch {
      // Agent service may not be running
    }
  };

  const handlePauseFiling = async (filingId: string) => {
    setFilings((prev) =>
      prev.map((f) =>
        f._id === filingId
          ? { ...f, status: "paused_user", updatedAt: Date.now() }
          : f
      )
    );

    try {
      await fetch(`/api/agent/pause/${filingId}`, { method: "POST" });
    } catch {
      // Agent service may not be running
    }
  };

  const handleResumeFiling = async (filingId: string) => {
    try {
      await fetch(`/api/agent/resume/${filingId}`, { method: "POST" });
      setFilings((prev) =>
        prev.map((f) =>
          f._id === filingId ? { ...f, status: "in_progress", updatedAt: Date.now() } : f
        )
      );
    } catch { /* agent service may not be running */ }
  };

  const handleApproveFiling = async (filingId: string) => {
    try {
      await fetch(`/api/agent/approve/${filingId}`, { method: "POST" });
      setFilings((prev) =>
        prev.map((f) =>
          f._id === filingId ? { ...f, status: "approved", updatedAt: Date.now() } : f
        )
      );
    } catch { /* agent service may not be running */ }
  };

  const handleRejectFiling = async (filingId: string) => {
    try {
      await fetch(`/api/agent/reject/${filingId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "User requested revisions" }),
      });
      setFilings((prev) =>
        prev.map((f) =>
          f._id === filingId ? { ...f, status: "rejected", updatedAt: Date.now() } : f
        )
      );
    } catch { /* agent service may not be running */ }
  };

  const handleCreateFiling = (type: string) => {
    const newFiling: Filing = {
      _id: String(Date.now()),
      type,
      status: "draft",
      progress: 0,
      updatedAt: Date.now(),
    };
    setFilings((prev) => [...prev, newFiling]);
    setActiveFilingType(type);
    setShowNewFiling(false);
  };

  const viewTabs = [
    { id: "filings" as const, icon: FileText, label: t("mc.filings") },
    { id: "documents" as const, icon: Upload, label: t("mc.documents") },
    { id: "chat" as const, icon: MessageSquare, label: t("mc.chat") },
    { id: "browser" as const, icon: Monitor, label: t("mc.browser") },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-bold text-gray-900">
                {t("app.title")}
              </h1>
              <span className="text-xs text-gray-400 hidden sm:inline">
                {t("app.subtitle")}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">{userName}</span>
              <button
                onClick={onLogout}
                className="text-gray-400 hover:text-gray-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* UPL Disclaimer Banner */}
      <div className="bg-amber-50 border-b border-amber-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5">
          <p className="text-xs text-amber-800 text-center">
            {t("upl.banner")}
          </p>
        </div>
      </div>

      {/* Filing Type Tabs */}
      <div className="bg-white">
        <div className="max-w-7xl mx-auto">
          <FilingTabs
            tabs={filingTabs}
            activeTab={activeFilingType}
            onTabChange={(type) => { setActiveFilingType(type); setActiveView("filings"); }}
          />
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* View Selector */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex gap-1 bg-white rounded-lg border border-gray-200 p-1">
            {viewTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveView(tab.id)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeView === tab.id
                    ? "bg-blue-50 text-blue-700"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowNewFiling(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> {t("mc.newFiling")}
          </button>
        </div>

        {/* New Filing Modal */}
        {showNewFiling && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
              <h2 className="text-lg font-semibold mb-4">
                {t("mc.createNewFiling")}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {FILING_TYPES.map((ft) => {
                  const exists = filings.some((f) => f.type === ft.id);
                  return (
                  <button
                    key={ft.id}
                    onClick={() => handleCreateFiling(ft.id)}
                    disabled={exists}
                    className={`rounded-xl border border-gray-200 p-4 text-left transition-colors ${exists ? "opacity-50 cursor-not-allowed bg-gray-50" : "hover:border-blue-300 hover:bg-blue-50"}`}
                  >
                    <span className="text-sm font-medium">{ft.id}</span>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {ft.description}
                    </p>
                    {exists && <p className="text-xs text-gray-400 mt-1">{t("mc.alreadyCreated")}</p>}
                  </button>
                  );
                })}
              </div>
              <button
                onClick={() => setShowNewFiling(false)}
                className="mt-4 w-full rounded-lg border border-gray-200 py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                {t("mc.cancel")}
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Panel */}
          <div className="lg:col-span-2 space-y-6">
            {activeView === "filings" && (
              <>
                {currentFiling ? (
                  <FilingCard
                    filing={currentFiling}
                    onStart={handleStartFiling}
                    onPause={handlePauseFiling}
                    onReview={() => {}}
                    onResume={handleResumeFiling}
                    onApprove={handleApproveFiling}
                    onReject={handleRejectFiling}
                  />
                ) : (
                  <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
                    <FileText className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                    <p className="text-sm text-gray-500">
                      {t("mc.noFiling", { filingType: activeFilingType })}
                    </p>
                    <button
                      onClick={() => handleCreateFiling(activeFilingType)}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      <Plus className="h-3.5 w-3.5" /> {t("mc.createFiling", { filingType: activeFilingType })}
                    </button>
                  </div>
                )}

                {currentFiling?.status === "in_progress" && (
                  <div className="rounded-xl border border-gray-200 bg-white p-5">
                    <h3 className="text-sm font-medium text-gray-900 mb-4">
                      {t("mc.agentProgress")}
                    </h3>
                    <ProgressTracker
                      steps={activeSteps}
                      progress={currentFiling.progress}
                    />
                  </div>
                )}
              </>
            )}

            {activeView === "documents" && (
              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <h3 className="text-sm font-medium text-gray-900 mb-4">
                  {t("mc.uploadDocuments")}
                </h3>
                <DocumentUpload onUpload={() => {}} />
              </div>
            )}

            {activeView === "chat" && (
              <div className="rounded-xl border border-gray-200 bg-white h-[600px]">
                <AgentChat
                  onSendMessage={handleSendMessage}
                  messages={messages}
                  isLoading={isAgentLoading}
                />
              </div>
            )}

            {activeView === "browser" && (
              <BrowserReplay
                isActive={currentFiling?.status === "in_progress"}
              />
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Filing Summary */}
            <div className="rounded-xl border border-gray-200 bg-white p-5">
              <h3 className="text-sm font-medium text-gray-900 mb-3">
                {t("mc.allFilings")}
              </h3>
              <div className="space-y-2">
                {filings.map((f) => (
                  <button
                    key={f._id}
                    onClick={() => {
                      setActiveFilingType(f.type);
                      setActiveView("filings");
                    }}
                    className="w-full flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 text-left hover:bg-gray-50 transition-colors"
                  >
                    <div>
                      <span className="text-sm font-medium">{f.type}</span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <div className="h-1 w-16 bg-gray-100 rounded-full">
                          <div
                            className="h-full bg-blue-500 rounded-full"
                            style={{ width: `${f.progress}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-500">
                          {f.progress}%
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-xs rounded-full px-2 py-0.5 ${STATUS_COLORS[f.status]}`}
                    >
                      {f.status.replace("_", " ")}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Activity Feed */}
            <div className="rounded-xl border border-gray-200 bg-white p-5">
              <h3 className="text-sm font-medium text-gray-900 mb-3">
                {t("mc.recentActivity")}
              </h3>
              <ActivityFeed activities={activities} />
            </div>

            {/* Trust & Safety */}
            <div className="rounded-xl border border-gray-200 bg-white p-5">
              <h3 className="text-sm font-medium text-gray-900 mb-3">
                Trust & Safety
              </h3>
              <div className="space-y-2 text-xs text-gray-500">
                <p>Documents encrypted at rest. PII never sent to AI models.</p>
                <p>This tool is not a law firm and does not provide legal advice.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
