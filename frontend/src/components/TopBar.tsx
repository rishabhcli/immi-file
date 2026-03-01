"use client";

import { Pause, Play, CheckCircle, Loader2, Shield, Globe } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { SUPPORTED_LANGUAGES, type Locale } from "@/lib/i18n";
import type { AgentMode } from "@/lib/hooks/useFilingManager";
import { useApp } from "@/lib/context/AppContext";

interface TopBarProps {
  autonomousMode: boolean;
  agentMode: AgentMode;
  launchStep: number;
  launchSteps: string[];
  uiMode: "guided" | "expert";
  onToggleMode: (mode: "guided" | "expert") => void;
  onToggleAutonomous: (on: boolean) => void;
  onRun: () => void;
  onPause: () => void;
  onResume: () => void;
  onNewFiling: () => void;
}

export function TopBar({
  agentMode,
  launchStep,
  launchSteps,
  onRun,
  onPause,
  onResume,
  onNewFiling,
}: TopBarProps) {
  const pathname = usePathname();
  const { locale, setLocale, t } = useLanguage();
  const { beginnerOnboarding } = useApp();

  const navItems: Array<{ href: string; label: string }> = [
    { href: "/home", label: t("nav.home") },
    ...(beginnerOnboarding?.isBeginner
      ? [{ href: "/prepare", label: t("nav.prepare") }]
      : []),
    { href: "/filings", label: t("nav.filings") },
    { href: "/workspace", label: t("nav.workspace") },
  ];

  const runButtonConfig = (() => {
    switch (agentMode) {
      case "idle":
        return { label: t("filing.startFiling"), icon: Play, disabled: true, style: "bg-gray-200 text-gray-500 cursor-not-allowed" };
      case "ready":
        return { label: t("filing.startFiling"), icon: Play, disabled: false, style: "bg-brand-500 text-white hover:bg-brand-600" };
      case "launching":
        return { label: t("agent.initializing"), icon: Loader2, disabled: true, style: "bg-brand-500 text-white" };
      case "running":
        return { label: t("filing.pause"), icon: Pause, disabled: false, style: "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50" };
      case "paused":
        return { label: t("filing.resumeAgent"), icon: Play, disabled: false, style: "bg-brand-500 text-white hover:bg-brand-600" };
      case "complete":
        return { label: t("top.viewResults"), icon: CheckCircle, disabled: false, style: "bg-[#2e8540] text-white hover:bg-[#256d35]" };
    }
  })();

  const RunIcon = runButtonConfig.icon;

  const handleRunClick = () => {
    if (agentMode === "ready") onRun();
    else if (agentMode === "running") onPause();
    else if (agentMode === "paused") onResume();
  };

  return (
    <div className="flex-shrink-0 z-30">
      {/* Main header */}
      <header className="h-14 border-b border-gray-200 bg-white/95 backdrop-blur-sm flex items-center justify-between px-6">
        {/* Left: Branding */}
        <div className="flex items-center gap-4">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-sm">
            <Shield className="h-4.5 w-4.5 text-white" />
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-gray-900">{t("mc.header")}</span>
            <span className="text-xs text-gray-400 hidden sm:inline">{t("top.workspaceSubtitle")}</span>
            {/* Compact unofficial badge */}
            <span className="hidden lg:inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/60 px-2.5 py-0.5 text-[10px] font-medium text-amber-700">
              <Shield className="h-2.5 w-2.5" />
              Unofficial tool
            </span>
          </div>
          {agentMode === "running" && (
            <span className="flex items-center gap-1.5 text-xs font-medium ml-1 rounded-full bg-emerald-50 border border-emerald-200/60 px-2.5 py-1 text-emerald-700">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              {t("top.agentActive")}
            </span>
          )}

          {/* Nav tabs */}
          <nav className="hidden sm:flex items-center gap-1 ml-6">
            {navItems.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                  pathname === href
                    ? "bg-brand-50 text-brand-700"
                    : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Center: Launch sequence (only during launching) */}
        {agentMode === "launching" && (
          <div className="flex items-center gap-6">
            {launchSteps.map((step, i) => (
              <div key={i} className={cn(
                "flex items-center gap-1.5 text-xs transition-all duration-300",
                i <= launchStep ? "text-brand-600 opacity-100" : "text-gray-300 opacity-50"
              )}>
                {i < launchStep ? (
                  <CheckCircle className="h-3.5 w-3.5 text-[#2e8540]" />
                ) : i === launchStep ? (
                  <Loader2 className="h-3.5 w-3.5 text-brand-400 animate-spin" />
                ) : (
                  <div className="h-3.5 w-3.5 rounded-full border border-gray-300" />
                )}
                <span className="font-medium">{step}</span>
              </div>
            ))}
          </div>
        )}

        {/* Right: Language + Run button + New Filing */}
        <div className="flex items-center gap-2.5">
          {/* Language selector */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-gray-500 rounded-lg border border-gray-200 px-2.5 py-1.5 hover:bg-gray-50 transition-colors">
            <Globe className="h-3.5 w-3.5 text-gray-400" />
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="bg-transparent text-xs text-gray-600 focus:outline-none cursor-pointer pr-1"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          <div className="h-5 w-px bg-gray-200 hidden sm:block" />

          {/* Run/Pause Button */}
          <button
            onClick={handleRunClick}
            disabled={runButtonConfig.disabled}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2",
              runButtonConfig.style
            )}
          >
            <RunIcon className={cn("h-3.5 w-3.5", agentMode === "launching" && "animate-spin")} />
            {runButtonConfig.label}
          </button>

          {/* New Filing (when idle/complete) */}
          {(agentMode === "idle" || agentMode === "complete") && (
            <button
              onClick={onNewFiling}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2"
            >
              + {t("mc.newFiling")}
            </button>
          )}
        </div>
      </header>

    </div>
  );
}
