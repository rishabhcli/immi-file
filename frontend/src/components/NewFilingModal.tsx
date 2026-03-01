"use client";

import { FILING_TYPES, cn } from "@/lib/utils";
import { Clock } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { Filing } from "@/lib/hooks/useFilingManager";

interface NewFilingModalProps {
  filings: Filing[];
  onCreateFiling: (type: string) => void;
  onClose: () => void;
}

export function NewFilingModal({ filings, onCreateFiling, onClose }: NewFilingModalProps) {
  const { t } = useLanguage();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl animate-scale-in">
        <h2 className="text-lg font-semibold mb-1">{t("mc.createNewFiling")}</h2>
        <p className="text-xs text-gray-500 mb-4">{t("mc.selectVisaType")}</p>
        <div className="grid grid-cols-3 gap-2.5 max-h-[60vh] overflow-y-auto">
          {FILING_TYPES.map((ft) => {
            const exists = filings.some((f) => f.type === ft.id);
            const isPreview = !['H-1B','H-4','I-130','I-485','I-765','I-765-OPT','I-131'].includes(ft.id);
            return (
              <button
                key={ft.id}
                onClick={() => onCreateFiling(ft.id)}
                disabled={exists}
                className={cn(
                  "rounded-xl border p-3 text-left transition-all duration-200 relative",
                  exists
                    ? "opacity-50 cursor-not-allowed bg-gray-50 border-gray-200"
                    : "border-gray-200 hover:border-brand-300 hover:bg-brand-50 hover:shadow-md"
                )}
              >
                {isPreview && (
                  <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-md bg-purple-100 text-purple-700 px-1.5 py-0.5 text-[10px] font-semibold">
                    <Clock className="h-2.5 w-2.5" /> {t("mc.preview")}
                  </span>
                )}
                <span className="text-sm font-medium">{ft.id}</span>
                <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">{ft.description}</p>
                {isPreview && !exists && (
                  <p className="text-[10px] text-purple-600 mt-1 leading-snug">{t("mc.previewDescription")}</p>
                )}
                {exists && (
                  <p className="text-[11px] text-gray-400 mt-1">{t("mc.alreadyCreated")}</p>
                )}
              </button>
            );
          })}
        </div>
        <button
          onClick={onClose}
          className="mt-4 w-full rounded-lg border border-gray-200 py-2 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
        >
          {t("mc.cancel")}
        </button>
      </div>
    </div>
  );
}
