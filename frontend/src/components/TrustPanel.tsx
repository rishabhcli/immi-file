"use client";

import { useState, useEffect } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle,
  Upload,
  ChevronRight,
  FileWarning,
  Flag,
  ClipboardCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { RiskData, AgentMode } from "@/lib/hooks/useFilingManager";

interface TrustPanelProps {
  riskData: RiskData;
  agentMode: AgentMode;
  onOpenReview: () => void;
  onUploadDoc: () => void;
}

function AnimatedScore({ score }: { score: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const duration = 700;
    const start = display;
    const diff = score - start;
    if (diff === 0) return;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + diff * eased));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score]);

  const color = display >= 90 ? "text-emerald-600" : display >= 70 ? "text-amber-600" : display >= 50 ? "text-orange-600" : "text-red-600";
  const barColor = display >= 90 ? "bg-emerald-400" : display >= 70 ? "bg-amber-400" : display >= 50 ? "bg-orange-400" : "bg-red-400";
  const label = display >= 90 ? "High confidence" : display >= 70 ? "Needs attention" : display >= 50 ? "Multiple issues" : "Blocked";

  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className={cn("h-4 w-4", color)} />
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Trust Score</span>
        </div>
        <span className={cn("text-2xl font-bold tabular-nums", color)}>{display}</span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-1">
        <div
          className={cn("h-full rounded-full confidence-fill", barColor)}
          style={{ width: `${display}%` }}
        />
      </div>
      <p className={cn("text-xs font-medium", color)}>{label}</p>
    </div>
  );
}

export function TrustPanel({ riskData, agentMode, onOpenReview, onUploadDoc }: TrustPanelProps) {
  const hasMissingDocs = riskData.missingDocs.length > 0;
  const hasRiskFlags = riskData.riskFlags.length > 0;
  const hasApprovals = riskData.pendingApprovals.length > 0;

  return (
    <aside className="w-72 border-l border-gray-200 bg-white flex flex-col flex-shrink-0 h-full overflow-y-auto">
      <div className="px-4 pt-4 pb-3 border-b border-gray-100">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Trust & Risk</h2>
      </div>

      <div className="p-4 space-y-5 flex-1">
        {/* Trust Score */}
        <AnimatedScore score={riskData.trustScore} />

        {/* Missing Documents */}
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <FileWarning className={cn("h-3.5 w-3.5", hasMissingDocs ? "text-amber-500" : "text-emerald-500")} />
            <span className="text-xs font-semibold text-gray-700">
              Missing Documents ({riskData.missingDocs.length})
            </span>
          </div>
          {hasMissingDocs ? (
            <div className="space-y-1.5">
              {riskData.missingDocs.map((doc, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-lg border border-amber-100 bg-amber-50/50 px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3 w-3 text-amber-500 flex-shrink-0" />
                    <span className="text-xs text-amber-800">{doc.name}</span>
                  </div>
                  <button
                    onClick={onUploadDoc}
                    className="text-xs font-medium text-brand-600 hover:text-brand-700"
                  >
                    Upload
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 rounded-lg px-2.5 py-1.5">
              <CheckCircle className="h-3 w-3" />
              All documents provided
            </div>
          )}
        </div>

        {/* Risk Flags */}
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <Flag className={cn("h-3.5 w-3.5", hasRiskFlags ? "text-red-500" : "text-emerald-500")} />
            <span className="text-xs font-semibold text-gray-700">
              Risk Flags ({riskData.riskFlags.length})
            </span>
          </div>
          {hasRiskFlags ? (
            <div className="space-y-1.5">
              {riskData.riskFlags.map((flag, i) => (
                <div
                  key={i}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-xs",
                    flag.severity === "high" ? "border-red-200 bg-red-50 text-red-800" :
                    flag.severity === "medium" ? "border-amber-200 bg-amber-50 text-amber-800" :
                    "border-gray-200 bg-gray-50 text-gray-700"
                  )}
                >
                  {flag.message}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 rounded-lg px-2.5 py-1.5">
              <CheckCircle className="h-3 w-3" />
              All fields validated
            </div>
          )}
        </div>

        {/* Pending Approvals */}
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <ClipboardCheck className={cn("h-3.5 w-3.5", hasApprovals ? "text-brand-500" : "text-gray-400")} />
            <span className="text-xs font-semibold text-gray-700">
              Approvals ({riskData.pendingApprovals.length})
            </span>
          </div>
          {hasApprovals ? (
            <div className="space-y-1.5">
              {riskData.pendingApprovals.map((approval, i) => (
                <button
                  key={i}
                  onClick={onOpenReview}
                  className="w-full flex items-center justify-between rounded-lg border border-brand-100 bg-brand-50/50 px-2.5 py-2 text-left hover:bg-brand-50 transition-colors group"
                >
                  <span className="text-xs text-brand-800 font-medium">{approval.label}</span>
                  <ChevronRight className="h-3 w-3 text-brand-400 group-hover:translate-x-0.5 transition-transform" />
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-400">No approvals pending</p>
          )}
        </div>
        {/* Quick Upload */}
        {hasMissingDocs && (
          <div
            onClick={onUploadDoc}
            className="border-2 border-dashed border-gray-200 rounded-lg p-3 text-center cursor-pointer hover:border-brand-300 hover:bg-brand-50/20 transition-all duration-200"
          >
            <Upload className="h-4 w-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">Drop documents here</p>
          </div>
        )}
      </div>

      {/* Review CTA at bottom */}
      {agentMode === "complete" && (
        <div className="p-4 border-t border-gray-100">
          <button
            onClick={onOpenReview}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 hover:bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:shadow-md transition-shadow"
          >
            <ClipboardCheck className="h-4 w-4" />
            Review & Approve
          </button>
        </div>
      )}

      {/* Trust Center link */}
      <div className="p-4 border-t border-gray-200">
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-2">
          <h4 className="text-xs font-semibold text-gray-700">Trust Center</h4>
          <ul className="space-y-1 text-xs text-gray-500">
            <li>
              <a href="https://www.uscis.gov/avoid-scams" target="_blank" rel="noopener noreferrer" className="text-brand-400 hover:text-brand-500 underline">
                USCIS: How to Avoid Scams
              </a>
            </li>
            <li>
              <a href="https://consumer.ftc.gov/articles/immigration-scams" target="_blank" rel="noopener noreferrer" className="text-brand-400 hover:text-brand-500 underline">
                FTC: Immigration Scam Alerts
              </a>
            </li>
            <li className="pt-1 text-gray-400 leading-relaxed">
              This tool does not submit forms, make payments, or provide legal advice.
            </li>
          </ul>
        </div>
      </div>
    </aside>
  );
}
