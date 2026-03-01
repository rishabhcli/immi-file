"use client";

import { useLanguage, getLanguageName } from "@/lib/i18n/LanguageContext";

export function LanguageSwitchBanner() {
  const { t, switchedToLocale, undoLanguageSwitch, dismissSwitchToast } =
    useLanguage();

  if (!switchedToLocale) return null;

  const langName = getLanguageName(switchedToLocale);

  return (
    <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 flex items-center justify-center gap-3 animate-fade-in">
      <p className="text-sm text-emerald-800">
        {t("lang.switchedTo", { language: langName })}
      </p>
      <button
        onClick={undoLanguageSwitch}
        className="rounded-md bg-white border border-emerald-300 px-3 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 transition-colors"
      >
        {t("lang.undo")}
      </button>
      <button
        onClick={dismissSwitchToast}
        className="text-emerald-400 hover:text-emerald-600 text-xs transition-colors"
        aria-label="Dismiss"
      >
        &times;
      </button>
    </div>
  );
}

export function ComplianceBanner() {
  const { locale, t } = useLanguage();
  if (locale === "en") return null;

  return (
    <div className="bg-blue-50 border-b border-blue-200 px-4 py-1.5">
      <p className="text-xs text-blue-800 text-center">
        {t("lang.complianceNotice")}
      </p>
    </div>
  );
}
