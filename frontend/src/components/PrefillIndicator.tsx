"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface PrefillIndicatorProps {
  children: React.ReactNode;
}

export function PrefillIndicator({ children }: PrefillIndicatorProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const { t } = useLanguage();

  return (
    <div className="relative inline-flex items-center gap-1">
      {children}
      <div
        className="relative"
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        <Info className="h-3.5 w-3.5 text-blue-500 cursor-help" />
        {showTooltip && (
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 px-2 py-1 rounded bg-gray-900 text-white text-xs whitespace-nowrap z-10">
            {t("profile.prefillTooltip")}
            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
          </div>
        )}
      </div>
    </div>
  );
}
