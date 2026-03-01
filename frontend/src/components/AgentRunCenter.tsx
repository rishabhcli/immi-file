"use client";

import { useRef, useEffect } from "react";
import {
  CheckCircle,
  Circle,
  Loader2,
  XCircle,
  AlertTriangle,
  Globe,
  Edit3,
  Database,
  Upload,
  Shield,
  AlertCircle,
  CheckSquare,
  Settings,
  Play,
  Plus,
  FileText,
  HelpCircle,
  Wand2,
} from "lucide-react";
import { cn, formatTimestamp } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { t } from "@/lib/i18n";
import type { Step, NarrationEntry, AgentMode } from "@/lib/hooks/useFilingManager";

interface AgentRunCenterProps {
  agentMode: AgentMode;
  steps: Step[];
  narration: NarrationEntry[];
  currentFiling?: { type: string; progress: number; status: string };
  justCreatedFilingType: string | null;
  uiMode: "guided" | "expert";
  onNewFiling: () => void;
  onFile?: () => void;
  onGuidedHelp?: () => void;
  onFullAI?: () => void;
  onUploadDocs?: () => void;
}

const StepStatusIcon = ({ status }: { status: Step["status"] }) => {
  switch (status) {
    case "completed": return <CheckCircle className="h-4.5 w-4.5 text-emerald-500" />;
    case "in_progress": return <Loader2 className="h-4.5 w-4.5 text-brand-500 animate-spin" />;
    case "failed": return <XCircle className="h-4.5 w-4.5 text-red-500" />;
    case "needs_review": return <AlertTriangle className="h-4.5 w-4.5 text-amber-500" />;
    default: return <Circle className="h-4.5 w-4.5 text-gray-300" />;
  }
};

const NARRATION_ICONS: Record<string, typeof Globe> = {
  navigate: Globe,
  fill_field: Edit3,
  read_memory: Database,
  upload_doc: Upload,
  mfa_detected: Shield,
  error: AlertCircle,
  approval: CheckSquare,
  system: Settings,
};

const NARRATION_COLORS: Record<string, string> = {
  navigate: "bg-teal-50 text-teal-600",
  fill_field: "bg-brand-50 text-brand-600",
  read_memory: "bg-purple-50 text-purple-600",
  upload_doc: "bg-emerald-50 text-emerald-600",
  mfa_detected: "bg-orange-50 text-orange-600",
  error: "bg-red-50 text-red-600",
  approval: "bg-emerald-50 text-emerald-600",
  system: "bg-gray-50 text-gray-600",
};

function ConfidenceBar({ confidence }: { confidence?: number }) {
  if (confidence == null) return null;
  return (
    <div className="flex items-center gap-2 mt-1">
      <div className="flex-1 h-1 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full confidence-fill",
            confidence >= 90 ? "bg-emerald-400" : confidence >= 70 ? "bg-amber-400" : "bg-red-400"
          )}
          style={{ width: `${confidence}%` }}
        />
      </div>
      <span className={cn(
        "text-[11px] font-semibold tabular-nums",
        confidence >= 90 ? "text-emerald-600" : confidence >= 70 ? "text-amber-600" : "text-red-600"
      )}>
        {confidence}%
      </span>
    </div>
  );
}

/** Translate technical agent messages into plain language */
function humanizeAction(action: string): string {
  const map: [RegExp, string][] = [
    [/typing into ein field/i, "Entering your employer's tax ID number"],
    [/typing into ssn/i, "Entering your Social Security Number"],
    [/navigat(ing|ed).*uscis/i, "Navigating to the USCIS portal"],
    [/navigat(ing|ed).*login\.gov/i, "Signing into Login.gov"],
    [/clicking.*login/i, "Signing into your account"],
    [/clicking.*submit/i, "Submitting the form"],
    [/clicking.*next/i, "Moving to the next section"],
    [/clicking.*continue/i, "Continuing to the next page"],
    [/clicking.*save/i, "Saving your progress"],
    [/check(ing|ed).*checkbox/i, "Selecting a checkbox option"],
    [/scrolling/i, "Scrolling the page"],
    [/reading.*page/i, "Reading the page content"],
    [/extract(ing|ed)/i, "Extracting information from the page"],
    [/verif(y|ying|ied)/i, "Verifying the information"],
    [/captcha/i, "Security check detected — your action may be needed"],
    [/mfa|multi.?factor/i, "Multi-factor authentication required"],
    [/screenshot/i, "Capturing a checkpoint"],
    [/dom|page\s*content/i, "Reading form fields on the page"],
    [/filling.*field/i, "Filling in a form field"],
    [/uploading/i, "Uploading your document"],
    [/waiting.*page/i, "Waiting for the page to load"],
    [/typing into.*name/i, "Entering your name"],
    [/typing into.*address/i, "Entering your address"],
    [/typing into.*phone/i, "Entering your phone number"],
    [/typing into.*email/i, "Entering your email address"],
    [/typing into.*date/i, "Entering a date"],
    [/typing into.*passport/i, "Entering your passport number"],
    [/typing into.*country/i, "Entering your country information"],
    [/selecting.*option/i, "Selecting an option from a dropdown"],
    [/typing into (\w+) field/i, "Filling in a form field"],
    [/load.*user.*profile/i, "Loading your saved profile information"],
    [/navigate.*portal/i, "Opening the government portal"],
    [/fill.*petitioner/i, "Entering petitioner/employer information"],
    [/fill.*beneficiary/i, "Entering beneficiary information"],
    [/upload.*supporting/i, "Uploading your supporting documents"],
    [/review.*validate/i, "Reviewing and validating all entries"],
    [/generat.*summary/i, "Generating your filing summary"],
  ];
  for (const [re, replacement] of map) {
    if (re.test(action)) return replacement;
  }
  // Clean fallback: strip technical prefixes
  let cleaned = action.replace(/^Step\s+\d+\/\d+:\s*/i, "");
  cleaned = cleaned.replace(/^Action:\s*/i, "");
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function AgentRunCenter({
  agentMode,
  steps,
  narration,
  currentFiling,
  justCreatedFilingType,
  uiMode,
  onNewFiling,
  onFile,
  onGuidedHelp,
  onFullAI,
  onUploadDocs,
}: AgentRunCenterProps) {
  const narrationRef = useRef<HTMLDivElement>(null);
  const { locale } = useLanguage();

  useEffect(() => {
    if (narrationRef.current) {
      requestAnimationFrame(() => {
        narrationRef.current?.scrollTo({ top: narrationRef.current.scrollHeight, behavior: "smooth" });
      });
    }
  }, [narration]);

  // Empty state — action cards dashboard
  if (!currentFiling || agentMode === "idle") {
    const actions = [
      { label: t("arc.action.file", locale), description: t("arc.action.file.desc", locale), icon: FileText, color: "bg-brand-50 text-brand-600", onClick: onFile },
      { label: t("arc.action.guided", locale), description: t("arc.action.guided.desc", locale), icon: HelpCircle, color: "bg-emerald-50 text-emerald-600", onClick: onGuidedHelp },
      { label: t("arc.action.fullAI", locale), description: t("arc.action.fullAI.desc", locale), icon: Wand2, color: "bg-purple-50 text-purple-600", onClick: onFullAI },
      { label: t("arc.action.upload", locale), description: t("arc.action.upload.desc", locale), icon: Upload, color: "bg-amber-50 text-amber-600", onClick: onUploadDocs },
    ];

    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--surface-bg)] px-6">
        {/* Filing creation confirmation */}
        {justCreatedFilingType && (
          <div className="mb-6 animate-filing-confirmed">
            <div className="flex items-center gap-2.5 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3">
              <CheckCircle className="h-4 w-4 text-emerald-500 flex-shrink-0" />
              <p className=”text-sm text-emerald-800 font-medium”>
                {t(“arc.filingCreated”, locale, { type: justCreatedFilingType })}
              </p>
            </div>
          </div>
        )}

        <div className=”text-center max-w-lg w-full animate-fade-in”>
          <div className=”h-14 w-14 rounded-2xl bg-brand-600 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-brand-500/20”>
            <Play className=”h-6 w-6 text-white” />
          </div>
          <h2 className=”text-xl font-bold text-gray-900 mb-1”>{t(“arc.workspaceTitle”, locale)}</h2>
          <p className=”text-sm text-gray-500 mb-2”>{t(“arc.whatToDo”, locale)}</p>

          {/* Onboarding hint for new users */}
          <div className=”mb-6 rounded-xl border border-brand-200 bg-gradient-to-br from-brand-50/40 to-white p-4 text-left”>
            <p className=”text-xs font-semibold text-brand-700 mb-2”>{t(“arc.gettingStarted”, locale)}</p>
            <ol className=”text-xs text-brand-800 space-y-1.5 list-decimal list-inside leading-relaxed”>
              <li>{t(“arc.step1”, locale)}</li>
              <li>{t(“arc.step2”, locale)}</li>
              <li>{t(“arc.step3”, locale)}</li>
            </ol>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {actions.map(({ label, description, icon: Icon, color, onClick }) => (
              <button
                key={label}
                onClick={onClick}
                className="rounded-xl border-2 border-gray-100 bg-white p-5 text-left hover:border-brand-300 transition-all duration-200 group card-hover ripple-container animate-float-up"
              >
                <div className={cn("h-10 w-10 rounded-lg flex items-center justify-center mb-3", color)}>
                  <Icon className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-gray-900 group-hover:text-brand-700 transition-colors">{label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{description}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const isActive = agentMode === "running" || agentMode === "launching";
  const overallProgress = currentFiling.progress;
  const currentStep = steps.find(s => s.status === "in_progress");

  return (
    <div className="flex-1 flex flex-col bg-[var(--surface-bg)] overflow-hidden">
      {/* Filing creation confirmation */}
      {justCreatedFilingType && (
        <div className="flex-shrink-0 mx-5 mt-3 animate-filing-confirmed">
          <div className="flex items-center gap-2.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5">
            <CheckCircle className="h-4 w-4 text-emerald-500 flex-shrink-0" />
            <p className="text-sm text-emerald-800 font-medium">
              {t("arc.filingCreated", locale, { type: justCreatedFilingType })}
            </p>
          </div>
        </div>
      )}

      {/* Overall progress header with step counter */}
      <div className="px-5 pt-4 pb-3 flex-shrink-0">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-semibold text-gray-900">{t("arc.agentProgress", locale)}</h2>
          <span className="text-xs font-semibold text-gray-500 tabular-nums">{overallProgress}%</span>
        </div>
        {steps.length > 0 && (
          <p className="text-xs text-gray-500 mb-1.5">
            {t("arc.stepOf", locale, { current: String(Math.max(1, steps.filter(s => s.status === 'completed').length + (currentStep ? 1 : 0))), total: String(steps.length) })}
            {currentStep && <span className="text-gray-400"> — {humanizeAction(currentStep.name)}</span>}
          </p>
        )}
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-700 ease-out",
              overallProgress === 100
                ? "bg-[#2e8540]"
                : "bg-brand-400",
              isActive && overallProgress < 100 && "progress-active"
            )}
            style={{ width: `${overallProgress}%` }}
          />
        </div>
      </div>

      {/* Guided mode: simplified single-column view with step checklist */}
      {uiMode === "guided" ? (
        <div className="flex-1 flex flex-col items-center justify-center px-8">
          {currentStep ? (
            <div className="text-center animate-fade-in w-full max-w-sm">
              <Loader2 className="h-10 w-10 text-brand-500 animate-spin mx-auto mb-4" />
              <p className="text-base font-medium text-gray-900 mb-1">{humanizeAction(currentStep.name)}</p>
              {currentStep.detail && (
                <p className="text-sm text-gray-500">{humanizeAction(currentStep.detail)}</p>
              )}
              {currentStep.confidence != null && (
                <div className="mt-3 w-48 mx-auto">
                  <ConfidenceBar confidence={currentStep.confidence} />
                </div>
              )}
              {/* Mini step checklist */}
              <div className="mt-6 space-y-1.5 text-left">
                {steps.map((step, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    {step.status === "completed" ? (
                      <CheckCircle className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                    ) : step.status === "in_progress" ? (
                      <Loader2 className="h-3.5 w-3.5 text-brand-500 animate-spin flex-shrink-0" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-gray-300 flex-shrink-0" />
                    )}
                    <span className={cn(
                      step.status === "completed" ? "text-emerald-700" :
                      step.status === "in_progress" ? "text-brand-700 font-medium" :
                      "text-gray-400"
                    )}>
                      {humanizeAction(step.name)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : overallProgress === 100 ? (
            <div className="text-center animate-fade-in">
              <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto mb-4" />
              <p className="text-base font-medium text-gray-900 mb-1">{t("arc.filingComplete", locale)}</p>
              <p className="text-sm text-gray-500">{t("arc.allStepsFinished", locale)}</p>
            </div>
          ) : (
            <div className="text-center animate-fade-in">
              <p className="text-sm text-gray-400">{t("arc.waitingForAgent", locale)}</p>
            </div>
          )}
        </div>
      ) : (
        /* Expert mode: Two-column stepper + narration */
        <div className="flex-1 flex overflow-hidden">
          {/* Stepper */}
          <div className="w-[280px] border-r border-gray-100 overflow-y-auto px-4 py-2 flex-shrink-0">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">{t("arc.steps", locale)}</h3>
            <div className="space-y-0.5">
              {steps.map((step, i) => (
                <div
                  key={i}
                  className={cn(
                    "rounded-lg p-2.5 transition-all duration-200 relative",
                    step.status === "in_progress" && "bg-brand-50/60 ring-1 ring-brand-100",
                    step.status === "needs_review" && "bg-amber-50/60 ring-1 ring-amber-100"
                  )}
                >
                  {/* Connecting line */}
                  {i < steps.length - 1 && (
                    <span
                      className={cn(
                        "absolute left-[18px] top-8 w-0.5 h-[calc(100%+2px)]",
                        step.status === "completed" ? "bg-emerald-200" : "bg-gray-100"
                      )}
                      aria-hidden="true"
                    />
                  )}
                  <div className="flex items-start gap-2.5 relative z-10">
                    <div className="mt-0.5 flex-shrink-0">
                      <StepStatusIcon status={step.status} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn(
                        "text-xs font-medium leading-tight",
                        step.status === "completed" ? "text-emerald-700" :
                        step.status === "in_progress" ? "text-brand-700" :
                        step.status === "failed" ? "text-red-700" :
                        step.status === "needs_review" ? "text-amber-700" :
                        "text-gray-400"
                      )}>
                        {step.name}
                      </p>
                      {step.detail && (
                        <p className="text-[11px] text-gray-400 mt-0.5 truncate">{step.detail}</p>
                      )}
                      {step.source && (
                        <p className="text-[11px] text-gray-400 mt-0.5">{t("arc.source", locale, { source: step.source })}</p>
                      )}
                      <ConfidenceBar confidence={step.confidence} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Narration log */}
          <div ref={narrationRef} className="flex-1 overflow-y-auto px-4 py-2">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">{t("arc.liveActivity", locale)}</h3>
            {narration.length === 0 ? (
              <div className="text-center py-12 animate-fade-in">
                <p className="text-xs text-gray-400">
                  {agentMode === "ready" ? t("arc.clickRunAgent", locale) : t("arc.waitingForAgent", locale)}
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {narration.map((entry, i) => {
                  const Icon = NARRATION_ICONS[entry.type] ?? Settings;
                  const color = NARRATION_COLORS[entry.type] ?? "bg-gray-50 text-gray-600";
                  return (
                    <div
                      key={entry.id}
                      className="narration-enter flex items-start gap-2.5 rounded-lg px-2.5 py-2 hover:bg-gray-50 transition-colors group"
                      style={{ animationDelay: `${Math.min(i * 30, 200)}ms` }}
                    >
                      <div className={cn("flex-shrink-0 h-6 w-6 rounded-full flex items-center justify-center mt-0.5", color)}>
                        <Icon className="h-3 w-3" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-gray-800 leading-relaxed">{humanizeAction(entry.detail)}</p>
                        {entry.field && (
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-gray-500">{entry.field}:</span>
                            <code className="text-[11px] font-mono bg-gray-100 px-1.5 py-0.5 rounded text-gray-700">{entry.value}</code>
                          </div>
                        )}
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-gray-400 tabular-nums">{formatTimestamp(entry.timestamp)}</span>
                          {entry.source && (
                            <span className="text-[10px] text-gray-400">· {entry.source}</span>
                          )}
                          {entry.confidence != null && (
                            <span className={cn(
                              "text-[10px] font-medium",
                              entry.confidence >= 90 ? "text-emerald-500" : entry.confidence >= 70 ? "text-amber-500" : "text-red-500"
                            )}>
                              {entry.confidence}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer: filing status + add another */}
      <div className="flex-shrink-0 px-5 py-3 border-t border-gray-100 flex items-center justify-between">
        <span className="text-xs text-gray-400">
          {currentFiling.type} · {currentFiling.status.replace(/_/g, " ")}{currentStep ? ` · ${humanizeAction(currentStep.name)}` : ''}
        </span>
        <button
          onClick={onNewFiling}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 hover:border-brand-200 hover:text-brand-700 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          {t("arc.addAnotherFiling", locale)}
        </button>
      </div>
    </div>
  );
}
