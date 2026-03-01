"use client";

import { Plus, FileText } from "lucide-react";
import { cn, STATUS_COLORS } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { t } from "@/lib/i18n";
import type { Filing } from "@/lib/hooks/useFilingManager";

interface FilingsViewProps {
  filings: Filing[];
  onSelectFiling: (type: string) => void;
  onCreateNew: () => void;
  onBack: () => void;
}

export function FilingsView({ filings, onSelectFiling, onCreateNew, onBack }: FilingsViewProps) {
  const { locale } = useLanguage();
  return (
    <div className="flex-1 flex flex-col bg-[var(--surface-bg)] overflow-y-auto">
      <div className="max-w-3xl mx-auto w-full px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{t("filings.title", locale)}</h2>
            <p className="text-sm text-gray-500 mt-0.5">{t("filings.subtitle", locale)}</p>
          </div>
          <button
            onClick={onBack}
            className="text-sm text-gray-500 hover:text-gray-700 font-medium transition-colors"
          >
            {t("filings.back", locale)}
          </button>
        </div>

        {/* Filings grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {filings.map((filing) => (
            <button
              key={filing._id}
              onClick={() => onSelectFiling(filing.type)}
              className="rounded-xl border-2 border-gray-100 bg-white p-5 text-left hover:border-brand-300 hover:shadow-md transition-all duration-200 group"
            >
              <div className="h-10 w-10 rounded-lg bg-brand-50 flex items-center justify-center mb-3 group-hover:bg-brand-100 transition-colors">
                <FileText className="h-5 w-5 text-brand-500" />
              </div>
              <p className="text-sm font-semibold text-gray-900">{filing.type}</p>
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-400 rounded-full transition-all duration-500"
                    style={{ width: `${filing.progress}%` }}
                  />
                </div>
                <span className="text-[11px] text-gray-400 tabular-nums">{filing.progress}%</span>
              </div>
              <span
                className={cn(
                  "inline-block text-[11px] rounded-full px-2 py-0.5 font-medium mt-2",
                  STATUS_COLORS[filing.status] ?? STATUS_COLORS.draft
                )}
              >
                {filing.status.replace(/_/g, " ")}
              </span>
            </button>
          ))}

          {/* Create New */}
          <button
            onClick={onCreateNew}
            className="rounded-xl border-2 border-dashed border-gray-200 bg-white p-5 text-left hover:border-brand-300 hover:bg-brand-50/30 transition-all duration-200 group flex flex-col items-center justify-center min-h-[140px]"
          >
            <div className="h-10 w-10 rounded-lg bg-gray-100 flex items-center justify-center mb-3 group-hover:bg-brand-100 transition-colors">
              <Plus className="h-5 w-5 text-gray-400 group-hover:text-brand-500 transition-colors" />
            </div>
            <p className="text-sm font-medium text-gray-500 group-hover:text-brand-600 transition-colors">{t("filings.createNew", locale)}</p>
          </button>
        </div>
      </div>
    </div>
  );
}
