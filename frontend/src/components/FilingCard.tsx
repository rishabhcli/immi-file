"use client";

import { cn, STATUS_COLORS, FILING_TYPES } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Play, Pause, Eye, RotateCcw, ShieldCheck, X, PenTool, AlertTriangle } from "lucide-react";

interface Filing {
  _id: string;
  type: string;
  status: string;
  progress: number;
  lastAgentAction?: string;
  updatedAt: number;
}

interface FilingCardProps {
  filing: Filing;
  onStart: (id: string) => void;
  onPause: (id: string) => void;
  onReview: (id: string) => void;
  onResume?: (id: string) => void;
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
}

export function FilingCard({
  filing,
  onStart,
  onPause,
  onReview,
  onResume,
  onApprove,
  onReject,
}: FilingCardProps) {
  const { t } = useLanguage();
  const typeInfo = FILING_TYPES.find((ft) => ft.id === filing.type);

  return (
    <div
      className={cn(
        "rounded-xl border bg-white p-5 shadow-sm hover:shadow-md transition-all duration-300",
        filing.status === "in_progress" && "border-l-4 border-l-brand-500 border-gray-100",
        filing.status === "pending_review" && "border-l-4 border-l-amber-400 border-gray-100",
        filing.status === "error" && "border-l-4 border-l-red-400 border-gray-100",
        filing.status === "paused_mfa" && "border-l-4 border-l-orange-400 border-gray-100",
        !["in_progress", "pending_review", "error", "paused_mfa"].includes(filing.status) && "border-gray-200"
      )}
    >
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            {filing.type}
          </h3>
          <p className="text-sm text-gray-500">
            {typeInfo?.description} &middot; Form {typeInfo?.form}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize",
            STATUS_COLORS[filing.status] ?? STATUS_COLORS.draft
          )}
        >
          {filing.status.replace("_", " ")}
        </span>
      </div>

      {/* Progress */}
      <div className="mt-4">
        <div className="flex justify-between text-xs text-gray-500 mb-1.5">
          <span className="font-medium">{t("filing.progress")}</span>
          <span className="tabular-nums font-semibold text-gray-700">{filing.progress}%</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-700 ease-out",
              filing.progress === 100
                ? "bg-[#2e8540]"
                : "bg-brand-400",
              filing.status === "in_progress" && filing.progress < 100 && "progress-active"
            )}
            style={{ width: `${filing.progress}%` }}
          />
        </div>
      </div>

      {filing.lastAgentAction && (
        <p className="mt-2 text-xs text-gray-500 truncate">
          {t("filing.last")} {filing.lastAgentAction}
        </p>
      )}

      {/* Actions */}
      <div className="mt-4 flex flex-wrap gap-2">
        {(filing.status === "draft" || filing.status === "in_progress") && (
          <button
            onClick={() => filing.status === "draft" ? onStart(filing._id) : onPause(filing._id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold shadow-sm hover:shadow-md transition-all duration-200",
              filing.status === "draft" 
                ? "bg-brand-500 text-white hover:bg-brand-600" 
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            )}
          >
            {filing.status === "draft" ? (
              <><Play className="h-3.5 w-3.5" /> {t("filing.startFiling")}</>
            ) : (
              <><Pause className="h-3.5 w-3.5" /> {t("filing.pause")}</>
            )}
          </button>
        )}
        {filing.status === "review" && (
          <button
            onClick={() => onReview(filing._id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 transition-colors"
          >
            <Eye className="h-3.5 w-3.5" /> {t("filing.review")}
          </button>
        )}
        {filing.status === "paused_mfa" && onResume && (
          <>
            <div className="w-full rounded-lg bg-orange-50 border border-orange-200 p-3 mb-1 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-orange-800 font-medium leading-relaxed">
                {t("filing.mfaPaused")}
              </p>
            </div>
            <button
              onClick={() => onResume(filing._id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-600 shadow-sm transition-all duration-200"
            >
              <Play className="h-3.5 w-3.5" /> {t("filing.resumeAgent")}
            </button>
          </>
        )}
        {filing.status === "paused_user" && onResume && (
          <button
            onClick={() => onResume(filing._id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-600 shadow-sm hover:shadow-md transition-all duration-200"
          >
            <Play className="h-3.5 w-3.5" /> {t("filing.resume")}
          </button>
        )}
        {filing.status === "pending_review" && (
          <>
            <div className="w-full rounded-lg bg-amber-50 border border-amber-200 p-3 mb-1 flex items-start gap-2">
              <Eye className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 font-medium leading-relaxed">
                {t("filing.pendingReview")}
              </p>
            </div>
            {onApprove && (
              <button
                onClick={() => onApprove(filing._id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shadow-sm hover:shadow-md transition-all duration-200"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> {t("filing.approve")}
              </button>
            )}
            {onReject && (
              <button
                onClick={() => onReject(filing._id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors"
              >
                <X className="h-3.5 w-3.5" /> {t("filing.requestRevisions")}
              </button>
            )}
          </>
        )}
        {filing.status === "pending_signature" && (
          <div className="w-full rounded-lg bg-purple-50 border border-purple-200 p-3">
            <p className="text-xs text-purple-800 font-medium flex items-center gap-1.5">
              <PenTool className="h-3.5 w-3.5" />
              {t("filing.pendingSignature")}
            </p>
          </div>
        )}
        {filing.status === "error" && (
          <button
            onClick={() => onStart(filing._id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {t("filing.retry")}
          </button>
        )}
      </div>
    </div>
  );
}
