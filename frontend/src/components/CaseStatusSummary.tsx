"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { STATUS_COLORS, FILING_TYPES } from "@/lib/utils";
import type { Filing } from "@/lib/hooks/useFilingManager";

interface CaseStatusSummaryProps {
  filing: Filing | undefined;
}

export function CaseStatusSummary({ filing }: CaseStatusSummaryProps) {
  const { t } = useLanguage();

  if (!filing) {
    return (
      <div className="rounded-lg border-2 border-dashed border-gray-200 bg-gray-50 p-3">
        <p className="text-xs font-medium text-gray-500">{t("case.noActiveFiling")}</p>
        <p className="text-xs text-gray-400 mt-1">{t("case.startFiling")}</p>
      </div>
    );
  }

  const typeInfo = FILING_TYPES.find((ft) => ft.id === filing.type);

  return (
    <div className="rounded-lg border border-gray-100 bg-white p-3 space-y-2 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-gray-500">{t("case.status")}</span>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
            STATUS_COLORS[filing.status] ?? STATUS_COLORS.draft
          }`}
        >
          {filing.status.replace("_", " ")}
        </span>
      </div>

      <div>
        <p className="text-sm font-semibold text-gray-900">
          {filing.type} &middot; {typeInfo?.form}
        </p>
        <p className="text-xs text-gray-500">{typeInfo?.description}</p>
      </div>

      <div>
        <div className="flex justify-between text-xs text-gray-500 mb-1">
          <span>{t("case.progress")}</span>
          <span>{filing.progress}%</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${
              filing.progress === 100
                ? "bg-[#2e8540]"
                : "bg-brand-400 progress-active"
            }`}
            style={{ width: `${filing.progress}%` }}
          />
        </div>
      </div>

      {filing.lastAgentAction && (
        <p className="text-xs text-gray-400 truncate">
          {t("case.lastAction")}: {filing.lastAgentAction}
        </p>
      )}
    </div>
  );
}
