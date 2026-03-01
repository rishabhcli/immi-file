"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";
import { AgentChat } from "./AgentChat";
import { CaseStatusSummary } from "./CaseStatusSummary";
import { ComplianceBanner } from "./LanguageSwitchBanner";
import {
  Plus,
  Upload,
  Calendar,
  UserCircle,
  LogOut,
  Shield,
} from "lucide-react";
import type { Filing, Message } from "@/lib/hooks/useFilingManager";

interface IdentityData {
  name: string;
  email: string;
  language: string;
}

interface LeftPanelProps {
  user: IdentityData | null;
  onIdentitySubmit: (data: IdentityData) => void;
  currentFiling?: Filing;
  messages: Message[];
  isAgentLoading: boolean;
  onSendMessage: (message: string) => void;
  onLogout: () => void;
  onStartNewFiling: () => void;
  onUploadDocument: () => void;
  onViewSchedule: () => void;
  onOpenProfile: () => void;
  profileCompletion?: number;
}

export function LeftPanel({
  user,
  onIdentitySubmit,
  currentFiling,
  messages,
  isAgentLoading,
  onSendMessage,
  onLogout,
  onStartNewFiling,
  onUploadDocument,
  onViewSchedule,
  onOpenProfile,
  profileCompletion,
}: LeftPanelProps) {
  const { t, detectAndSwitch } = useLanguage();

  const handleChatSend = (message: string) => {
    detectAndSwitch(message);
    onSendMessage(message);
  };

  if (!user) {
    return <IdentityCapture onSubmit={onIdentitySubmit} />;
  }

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="w-[400px] min-w-[400px] h-screen flex flex-col border-r border-gray-200 bg-white">
      {/* Accent stripe */}
      <div className="h-1 bg-brand-600 flex-shrink-0" />

      {/* User header */}
      <div className="px-4 py-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-brand-600 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-gray-400 font-medium">{t("panel.userHeader")}</p>
            <p className="text-sm font-semibold text-gray-900 truncate">{user.name}</p>
            <p className="text-xs text-gray-400 truncate">{user.email}</p>
          </div>
          <button
            onClick={onLogout}
            className="text-gray-300 hover:text-gray-500 p-1.5 rounded-lg hover:bg-gray-100 transition-all duration-200"
            title={t("auth.logout")}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ComplianceBanner />

      {/* Case status summary */}
      <div className="px-4 py-3 border-b border-gray-100">
        <CaseStatusSummary filing={currentFiling} />
      </div>

      {/* Chat */}
      <div className="flex-1 min-h-0 flex flex-col">
        <AgentChat
          onSendMessage={handleChatSend}
          messages={messages}
          isLoading={isAgentLoading}
        />
      </div>

      {/* Quick actions */}
      <div className="px-3 py-3 border-t border-gray-100 space-y-1.5">
        {profileCompletion !== undefined && (
          <div className="flex items-center gap-3 px-2 pb-2">
            <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-500 rounded-full transition-all duration-700 ease-out"
                style={{ width: `${profileCompletion}%` }}
              />
            </div>
            <span className="text-xs text-gray-400 tabular-nums font-medium">
              {t("panel.profileComplete", { percent: String(profileCompletion) })}
            </span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-1.5">
          <QuickAction icon={Plus} label={t("panel.startNewFiling")} onClick={onStartNewFiling} />
          <QuickAction icon={Upload} label={t("panel.uploadDocument")} onClick={onUploadDocument} />
          <QuickAction icon={Calendar} label={t("panel.viewSchedule")} onClick={onViewSchedule} />
          <QuickAction icon={UserCircle} label={t("panel.myProfile")} onClick={onOpenProfile} />
        </div>
      </div>
    </aside>
  );
}

function QuickAction({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Plus;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-xl border border-gray-100 px-3 py-2.5 text-xs font-medium text-gray-600 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 hover:shadow-sm transition-all duration-200 group"
    >
      <Icon className="h-3.5 w-3.5 text-gray-400 group-hover:text-brand-500 transition-colors" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function IdentityCapture({
  onSubmit,
}: {
  onSubmit: (data: IdentityData) => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [language, setLanguage] = useState("en");
  const [legalAck, setLegalAck] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name && email && legalAck) {
      onSubmit({ name, email, language });
    }
  };

  return (
    <aside className="w-[400px] min-w-[400px] h-screen flex flex-col items-center justify-center border-r border-gray-200 bg-white px-8">
      <div className="w-full max-w-sm animate-slide-up">
        <div className="text-center mb-8">
          <div className="h-14 w-14 rounded-2xl bg-brand-600 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-brand-500/20">
            <Shield className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{t("onboarding.heading")}</h1>
          <p className="mt-1.5 text-sm text-gray-500 leading-relaxed">{t("onboarding.subheading")}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              {t("onboarding.fullName")}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("onboarding.fullNamePlaceholder")}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none transition-all duration-200"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              {t("onboarding.email")}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("onboarding.emailPlaceholder")}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none transition-all duration-200"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              {t("onboarding.language")}
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none transition-all duration-200"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={legalAck}
              onChange={(e) => setLegalAck(e.target.checked)}
              className="mt-0.5 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
              required
            />
            <span className="text-xs text-gray-500 leading-relaxed">{t("onboarding.legalAck")}</span>
          </label>

          <button
            type="submit"
            disabled={!legalAck}
            className="w-full rounded-xl bg-brand-500 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {t("onboarding.startCase")}
          </button>

          <p className="text-xs text-gray-400 text-center">{t("onboarding.privacy")}</p>
        </form>
      </div>
    </aside>
  );
}
