"use client";

import { useState } from "react";
import { Globe, X, Download, Trash2, Edit3, User, AlertTriangle } from "lucide-react";
import { SUPPORTED_LANGUAGES, type Locale } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { ProfileFact } from "@/lib/hooks/useUserProfile";

interface ProfilePanelProps {
  userEmail: string;
  facts: ProfileFact[];
  onClose: () => void;
}

const CATEGORY_ORDER: ProfileFact["category"][] = [
  "personal",
  "identity",
  "employment",
  "immigration",
  "family",
];

export function ProfilePanel({ userEmail, facts, onClose }: ProfilePanelProps) {
  const { t, locale, setLocale } = useLanguage();
  const [showForgetConfirm, setShowForgetConfirm] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState("");

  const grouped = CATEGORY_ORDER.map((cat) => ({
    category: cat,
    label: t(`profile.category.${cat}`),
    facts: facts.filter((f) => f.category === cat),
  })).filter((g) => g.facts.length > 0);

  const handleDownload = () => {
    const data = JSON.stringify({ email: userEmail, facts }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `immifile-profile-${userEmail}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleForgetAll = async () => {
    if (deleteConfirmationText !== "DELETE") return;
    // In production, this would call an API to delete Supermemory data
    setShowForgetConfirm(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm animate-fade-in" onClick={onClose} />

      {/* Panel */}
      <div className="relative w-full max-w-md bg-white shadow-xl flex flex-col animate-slide-in-right">
        {/* Accent stripe */}
        <div className="h-1 bg-brand-600 flex-shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-gray-600" />
            <h2 className="text-lg font-semibold text-gray-900">{t("profile.title")}</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Actions */}
        <div className="flex gap-2 px-6 py-3 border-b border-gray-100">
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
            <Edit3 className="h-3.5 w-3.5" />
            {t("profile.editProfile")}
          </button>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <Download className="h-3.5 w-3.5" />
            {t("profile.downloadData")}
          </button>
          <button
            onClick={() => setShowForgetConfirm(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t("profile.forgetAll")}
          </button>
        </div>

        {/* Forget Confirmation */}
        {showForgetConfirm && (
          <div className="px-6 py-4 bg-red-50 border-b border-red-200">
            <div className="flex items-start gap-2 mb-3">
              <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-900 mb-1">{t("profile.forgetConfirm")}</p>
                <p className="text-xs text-red-700">{t("profile.forgetIrreversible")}</p>
              </div>
            </div>
            <div className="mb-3">
              <label className="block text-xs font-medium text-red-800 mb-1">{t("profile.typeDeleteConfirm")}</label>
              <input 
                type="text" 
                value={deleteConfirmationText}
                onChange={(e) => setDeleteConfirmationText(e.target.value)}
                placeholder="DELETE"
                className="w-full text-sm px-3 py-1.5 rounded border border-red-300 focus:ring-2 focus:ring-red-200 outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleForgetAll}
                disabled={deleteConfirmationText !== "DELETE"}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {t("profile.forgetYes")}
              </button>
              <button
                onClick={() => {
                  setShowForgetConfirm(false);
                  setDeleteConfirmationText("");
                }}
                className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 transition-colors"
              >
                {t("profile.forgetCancel")}
              </button>
            </div>
          </div>
        )}

        {/* Settings Block */}
        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            {t("profile.settings")}
          </h3>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <Globe className="h-4 w-4 text-gray-400" />
              {t("profile.language")}
            </div>
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="text-sm border border-gray-200 rounded-md px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Fact Categories */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
          {grouped.length === 0 && (
            <p className="text-sm text-gray-500 text-center py-8">
              {t("profile.emptyState")}
            </p>
          )}

          {grouped.map((group) => (
            <div key={group.category}>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                {group.label}
              </h3>
              <div className="space-y-1.5">
                {group.facts.map((fact, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between rounded-lg border border-gray-100 px-3 py-2 hover:bg-gray-50 hover:shadow-sm hover:border-gray-200 transition-all duration-200"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-gray-700 truncate">{fact.field}</p>
                      <p className="text-sm text-gray-900 truncate">{fact.value}</p>
                    </div>
                    <span className="flex-shrink-0 ml-2 rounded-full bg-brand-50 ring-1 ring-brand-100 px-2 py-0.5 text-xs text-brand-600 font-medium">
                      {t("profile.supermemorySource")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
