"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { ArrowLeft, ArrowRight, Check, Compass, MessageCircle, Send } from "lucide-react";
import { cn, FILING_TYPES } from "@/lib/utils";
import { useApp } from "@/lib/context/AppContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";

type Situation = "working_here" | "want_to_come" | "already_permanent" | "studying_here";
type Familiarity = "first_time" | "done_before";
type CurrentStatus = "h1b" | "f1" | "b1b2" | "green_card" | "no_status" | "other";
type FormFamiliarity = "never_heard" | "heard_not_filled" | "filled_before";
type GuidanceLevel = "maximum" | "moderate" | "minimal";

interface QuestionnaireResult {
  filingTypes: string[];
  uiMode: "guided" | "expert";
  isBeginner: boolean;
  currentStatus?: CurrentStatus;
  formFamiliarity?: FormFamiliarity;
  guidanceLevel?: GuidanceLevel;
}

interface QuestionnaireProps {
  onComplete: (result: QuestionnaireResult) => void;
}

const SITUATION_OPTIONS: { value: Situation; labelKey: string; descriptionKey: string }[] = [
  {
    value: "working_here",
    labelKey: "questionnaire.situation.working_here.label",
    descriptionKey: "questionnaire.situation.working_here.description",
  },
  {
    value: "want_to_come",
    labelKey: "questionnaire.situation.want_to_come.label",
    descriptionKey: "questionnaire.situation.want_to_come.description",
  },
  {
    value: "already_permanent",
    labelKey: "questionnaire.situation.already_permanent.label",
    descriptionKey: "questionnaire.situation.already_permanent.description",
  },
  {
    value: "studying_here",
    labelKey: "questionnaire.situation.studying_here.label",
    descriptionKey: "questionnaire.situation.studying_here.description",
  },
];

const GOAL_OPTIONS: Record<Situation, { value: string; labelKey: string; descriptionKey: string; filingType: string }[]> = {
  working_here: [
    {
      value: "keep_working",
      labelKey: "questionnaire.goal.working_here.keep_working.label",
      descriptionKey: "questionnaire.goal.working_here.keep_working.description",
      filingType: "H-1B",
    },
    {
      value: "spouse_help",
      labelKey: "questionnaire.goal.working_here.spouse_help.label",
      descriptionKey: "questionnaire.goal.working_here.spouse_help.description",
      filingType: "H-4",
    },
    {
      value: "stay_permanently",
      labelKey: "questionnaire.goal.working_here.stay_permanently.label",
      descriptionKey: "questionnaire.goal.working_here.stay_permanently.description",
      filingType: "I-485",
    },
    {
      value: "get_work_card",
      labelKey: "questionnaire.goal.working_here.get_work_card.label",
      descriptionKey: "questionnaire.goal.working_here.get_work_card.description",
      filingType: "I-765",
    },
    {
      value: "need_to_travel",
      labelKey: "questionnaire.goal.working_here.need_to_travel.label",
      descriptionKey: "questionnaire.goal.working_here.need_to_travel.description",
      filingType: "I-131",
    },
  ],
  already_permanent: [
    {
      value: "bring_family",
      labelKey: "questionnaire.goal.already_permanent.bring_family.label",
      descriptionKey: "questionnaire.goal.already_permanent.bring_family.description",
      filingType: "I-130",
    },
  ],
  want_to_come: [
    {
      value: "job_offer",
      labelKey: "questionnaire.goal.want_to_come.job_offer.label",
      descriptionKey: "questionnaire.goal.want_to_come.job_offer.description",
      filingType: "H-1B",
    },
    {
      value: "family_bringing",
      labelKey: "questionnaire.goal.want_to_come.family_bringing.label",
      descriptionKey: "questionnaire.goal.want_to_come.family_bringing.description",
      filingType: "I-130",
    },
  ],
  studying_here: [
    {
      value: "want_to_work",
      labelKey: "questionnaire.goal.studying_here.want_to_work.label",
      descriptionKey: "questionnaire.goal.studying_here.want_to_work.description",
      filingType: "I-765",
    },
    {
      value: "change_situation",
      labelKey: "questionnaire.goal.studying_here.change_situation.label",
      descriptionKey: "questionnaire.goal.studying_here.change_situation.description",
      filingType: "H-4",
    },
    {
      value: "stay_permanently",
      labelKey: "questionnaire.goal.studying_here.stay_permanently.label",
      descriptionKey: "questionnaire.goal.studying_here.stay_permanently.description",
      filingType: "I-485",
    },
  ],
};

const COMPANION_OPTIONS: Record<string, { value: string; labelKey: string; descriptionKey: string; filingType: string }[]> = {
  "I-485": [
    {
      value: "ead",
      labelKey: "questionnaire.companion.i485.ead.label",
      descriptionKey: "questionnaire.companion.i485.ead.description",
      filingType: "I-765",
    },
    {
      value: "travel",
      labelKey: "questionnaire.companion.i485.travel.label",
      descriptionKey: "questionnaire.companion.i485.travel.description",
      filingType: "I-131",
    },
  ],
  "H-1B": [
    {
      value: "h4",
      labelKey: "questionnaire.companion.h1b.h4.label",
      descriptionKey: "questionnaire.companion.h1b.h4.description",
      filingType: "H-4",
    },
  ],
};

const CURRENT_STATUS_OPTIONS: { value: CurrentStatus; labelKey: string }[] = [
  { value: "h1b", labelKey: "questionnaire.currentStatus.h1b" },
  { value: "f1", labelKey: "questionnaire.currentStatus.f1" },
  { value: "b1b2", labelKey: "questionnaire.currentStatus.b1b2" },
  { value: "green_card", labelKey: "questionnaire.currentStatus.green_card" },
  { value: "no_status", labelKey: "questionnaire.currentStatus.no_status" },
  { value: "other", labelKey: "questionnaire.currentStatus.other" },
];

const FORM_FAMILIARITY_OPTIONS: { value: FormFamiliarity; labelKey: string; descriptionKey: string }[] = [
  { value: "never_heard", labelKey: "questionnaire.formFamiliarity.never_heard.label", descriptionKey: "questionnaire.formFamiliarity.never_heard.description" },
  { value: "heard_not_filled", labelKey: "questionnaire.formFamiliarity.heard_not_filled.label", descriptionKey: "questionnaire.formFamiliarity.heard_not_filled.description" },
  { value: "filled_before", labelKey: "questionnaire.formFamiliarity.filled_before.label", descriptionKey: "questionnaire.formFamiliarity.filled_before.description" },
];

const GUIDANCE_LEVEL_OPTIONS: { value: GuidanceLevel; labelKey: string; descriptionKey: string }[] = [
  { value: "maximum", labelKey: "questionnaire.guidance.maximum.label", descriptionKey: "questionnaire.guidance.maximum.description" },
  { value: "moderate", labelKey: "questionnaire.guidance.moderate.label", descriptionKey: "questionnaire.guidance.moderate.description" },
  { value: "minimal", labelKey: "questionnaire.guidance.minimal.label", descriptionKey: "questionnaire.guidance.minimal.description" },
];

const STEP_LABEL_KEYS = [
  "questionnaire.steps.aboutYou",
  "questionnaire.steps.whatYouNeed",
  "questionnaire.steps.whileYouWait",
  "questionnaire.steps.experience",
  "questionnaire.steps.review",
];

interface ChatMsg {
  role: "user" | "assistant";
  text: string;
}

export function Questionnaire({ onComplete, onSkip }: QuestionnaireProps & { onSkip?: () => void }) {
  const { requireAuth } = useApp();
  const { t, detectAndSwitch } = useLanguage();
  const [step, setStep] = useState(0);
  const [situation, setSituation] = useState<Situation | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const [companions, setCompanions] = useState<string[]>([]);
  const [familiarity, setFamiliarity] = useState<Familiarity | null>(null);
  const [currentStatus, setCurrentStatus] = useState<CurrentStatus | null>(null);
  const [formFamiliarityAnswer, setFormFamiliarityAnswer] = useState<FormFamiliarity | null>(null);
  const [guidanceLevel, setGuidanceLevel] = useState<GuidanceLevel | null>(null);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleChatSend = async () => {
    const msg = chatInput.trim();
    if (!msg || chatLoading) return;
    detectAndSwitch(msg);
    setChatInput("");
    setChatMessages(prev => [...prev, { role: "user", text: msg }]);
    setChatLoading(true);
    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, filingType: null, userEmail: "" }),
      });
      const data = await res.json();
      const assistantText = data.response ?? t("questionnaire.chat.fallbackUnknown");
      setChatMessages(prev => [...prev, { role: "assistant", text: assistantText }]);
      detectAndSwitch(assistantText);
    } catch {
      const assistantText = t("questionnaire.chat.fallbackOffline");
      setChatMessages(prev => [...prev, { role: "assistant", text: assistantText }]);
    } finally {
      setChatLoading(false);
    }
  };

  const focusChat = () => {
    chatInputRef.current?.focus();
  };

  const primaryFilingType = goal
    ? GOAL_OPTIONS[situation!]?.find(g => g.value === goal)?.filingType ?? null
    : null;

  const availableCompanions = primaryFilingType ? COMPANION_OPTIONS[primaryFilingType] ?? [] : [];
  const hasCompanionStep = availableCompanions.length > 0;
  const isBeginner = familiarity === "first_time";

  // Beginner adds 3 extra steps after familiarity: currentStatus, formFamiliarity, guidanceLevel
  const baseSteps = hasCompanionStep ? 5 : 4; // situation, goal, [companions], familiarity, confirm
  const totalSteps = isBeginner ? baseSteps + 3 : baseSteps;
  const familiarityStep = hasCompanionStep ? 3 : 2;
  // Beginner-only steps come right after familiarity
  const currentStatusStep = isBeginner ? familiarityStep + 1 : -1;
  const formFamiliarityStep = isBeginner ? familiarityStep + 2 : -1;
  const guidanceLevelStep = isBeginner ? familiarityStep + 3 : -1;
  const confirmStep = totalSteps - 1;

  const canAdvance = () => {
    if (step === 0) return situation !== null;
    if (step === 1) return goal !== null;
    if (hasCompanionStep && step === 2) return true;
    if (step === familiarityStep) return familiarity !== null;
    if (isBeginner && step === currentStatusStep) return currentStatus !== null;
    if (isBeginner && step === formFamiliarityStep) return formFamiliarityAnswer !== null;
    if (isBeginner && step === guidanceLevelStep) return guidanceLevel !== null;
    return true;
  };

  const handleNext = () => {
    if (step < totalSteps - 1 && canAdvance()) {
      if (step === 1 && !hasCompanionStep) {
        setStep(familiarityStep);
      } else {
        setStep(step + 1);
      }
    }
  };

  const handleBack = () => {
    if (step > 0) {
      if (step === familiarityStep && !hasCompanionStep) {
        setStep(1);
      } else {
        setStep(step - 1);
      }
    }
  };

  const handleComplete = () => {
    if (!primaryFilingType || !familiarity) return;
    const filingTypes = [primaryFilingType];
    for (const c of companions) {
      const companion = availableCompanions.find(co => co.value === c);
      if (companion && !filingTypes.includes(companion.filingType)) {
        filingTypes.push(companion.filingType);
      }
    }
    onComplete({
      filingTypes,
      uiMode: familiarity === "first_time" ? "guided" : "expert",
      isBeginner,
      ...(isBeginner && {
        currentStatus: currentStatus ?? undefined,
        formFamiliarity: formFamiliarityAnswer ?? undefined,
        guidanceLevel: guidanceLevel ?? undefined,
      }),
    });
  };

  const getSummary = () => {
    const sitLabel = t(SITUATION_OPTIONS.find(s => s.value === situation)?.labelKey ?? "");
    const goalObj = goal && situation ? GOAL_OPTIONS[situation]?.find(g => g.value === goal) : null;
    const goalLabel = t(goalObj?.labelKey ?? "");
    const companionLabels = companions
      .map(c => availableCompanions.find(co => co.value === c)?.labelKey)
      .filter(Boolean)
      .map((key) => t(key ?? ""));
    const modeLabel = familiarity === "first_time"
      ? t("questionnaire.summary.mode.firstTime")
      : t("questionnaire.summary.mode.doneBefore");
    const statusLabel = currentStatus
      ? t(CURRENT_STATUS_OPTIONS.find(o => o.value === currentStatus)?.labelKey ?? "")
      : undefined;
    const guidanceLabel = guidanceLevel
      ? t(GUIDANCE_LEVEL_OPTIONS.find(o => o.value === guidanceLevel)?.labelKey ?? "")
      : undefined;
    return { sitLabel, goalLabel, companionLabels, modeLabel, statusLabel, guidanceLabel };
  };

  const beginnerStepLabels = isBeginner
    ? [
      t("questionnaire.steps.aboutYou"),
      t("questionnaire.steps.whatYouNeed"),
      ...(hasCompanionStep ? [t("questionnaire.steps.whileYouWait")] : []),
      t("questionnaire.steps.experience"),
      t("questionnaire.steps.yourStatus"),
      t("questionnaire.steps.theForm"),
      t("questionnaire.steps.guidance"),
      t("questionnaire.steps.review"),
    ]
    : (
      hasCompanionStep
        ? STEP_LABEL_KEYS.map((key) => t(key))
        : STEP_LABEL_KEYS.filter((_, i) => i !== 2).map((key) => t(key))
    );
  const activeStepLabels = beginnerStepLabels;
  const mappedStep = (() => {
    if (!hasCompanionStep && !isBeginner) {
      if (step <= 1) return step;
      return step - familiarityStep + 2;
    }
    if (!hasCompanionStep && isBeginner) {
      if (step <= 1) return step;
      return step - familiarityStep + 2;
    }
    return step;
  })();

  return (
    <div className="flex-1 flex items-center justify-center overflow-y-auto bg-[var(--surface-bg)] py-8">
      <div className="w-full max-w-5xl mx-4">

        {/* Header (above both columns) */}
        <div className="text-center mb-8">
          <div className="h-14 w-14 rounded-2xl bg-brand-600 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-brand-500/20">
            <Compass className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{t("questionnaire.header.title")}</h1>
          <p className="text-sm text-gray-500 mt-1">{t("questionnaire.header.subtitle")}</p>
        </div>

        {/* Progress dots (above both columns) */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {activeStepLabels.map((label, i) => (
            <div key={label} className="flex items-center gap-2">
              <div className={cn(
                "h-2.5 w-2.5 rounded-full transition-all duration-300",
                i < mappedStep ? "bg-brand-500" :
                i === mappedStep ? "bg-brand-500 ring-4 ring-brand-100" :
                "bg-gray-200"
              )} />
              {i < activeStepLabels.length - 1 && (
                <div className={cn(
                  "h-0.5 w-6 transition-colors duration-300",
                  i < mappedStep ? "bg-brand-300" : "bg-gray-200"
                )} />
              )}
            </div>
          ))}
        </div>

        {/* Two-column layout: chat + questionnaire card aligned at top */}
        <div className="flex gap-6 items-stretch">

          {/* Left: AI Chat Panel */}
          <div className="w-[380px] flex-shrink-0 rounded-2xl border border-gray-200 bg-white shadow-lg overflow-hidden flex flex-col">
            {/* Chat header */}
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-gray-100 bg-gray-50">
              <div className="h-8 w-8 rounded-full bg-brand-500 flex items-center justify-center">
                <MessageCircle className="h-4 w-4 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">{t("questionnaire.chat.aiAssistant")}</p>
                <p className="text-xs text-gray-400">{t("questionnaire.chat.aiAssistantDesc")}</p>
              </div>
            </div>

            {/* Chat messages */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {chatMessages.length === 0 && (
                <div className="text-center py-12">
                  <div className="h-12 w-12 rounded-xl bg-brand-100 flex items-center justify-center mx-auto mb-3">
                    <MessageCircle className="h-6 w-6 text-brand-500" />
                  </div>
                  <p className="text-sm font-medium text-gray-500 mb-1">{t("questionnaire.chat.notSureTitle")}</p>
                  <p className="text-xs text-gray-400 max-w-[260px] mx-auto">
                    {t("questionnaire.chat.emptyLine1")}
                  </p>
                  <p className="text-xs text-gray-300 mt-3 italic">
                    {t("questionnaire.chat.emptyLine2")}
                  </p>
                </div>
              )}
              {chatMessages.map((m, i) => (
                <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn(
                    "max-w-[85%] rounded-xl px-3 py-2 text-sm",
                    m.role === "user"
                      ? "bg-brand-500 text-white"
                      : "bg-gray-100 text-gray-800"
                  )}>
                    {m.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 rounded-xl px-3 py-2 text-sm text-gray-400">
                    {t("questionnaire.chat.thinking")}
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat input */}
            <div className="flex items-center gap-2 px-3 py-3 border-t border-gray-100">
              <input
                ref={chatInputRef}
                type="text"
                value={chatInput}
                onChange={(e) => { setChatInput(e.target.value); detectAndSwitch(e.target.value); }}
                onKeyDown={(e) => { if (e.key === "Enter") requireAuth(handleChatSend)(); }}
                placeholder={t("questionnaire.chat.inputPlaceholder")}
                className="flex-1 text-sm bg-transparent outline-none placeholder:text-gray-400 text-gray-900"
              />
              <button
                onClick={requireAuth(handleChatSend)}
                disabled={!chatInput.trim() || chatLoading}
                className="h-8 w-8 rounded-lg bg-brand-500 hover:bg-brand-600 flex items-center justify-center text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right: Questionnaire card */}
          <div className="flex-1 min-w-0 bg-white rounded-2xl shadow-lg border border-gray-100 p-8 min-h-[320px] flex flex-col">
            {/* Step 0: Situation */}
            {step === 0 && (
              <div className="flex-1 animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">{t("questionnaire.step.situation.title")}</h2>
                <p className="text-sm text-gray-500 mb-6">{t("questionnaire.step.situation.subtitle")}</p>
                <div className="space-y-2.5">
                  {SITUATION_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={requireAuth(() => { setSituation(opt.value); setGoal(null); setCompanions([]); })}
                      className={cn(
                        "w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all duration-200",
                        situation === opt.value
                          ? "border-brand-500 bg-brand-50 shadow-sm"
                          : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                      )}
                    >
                      <p className={cn("text-sm font-medium", situation === opt.value ? "text-brand-700" : "text-gray-900")}>{t(opt.labelKey)}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{t(opt.descriptionKey)}</p>
                    </button>
                  ))}
                  {/* "Something different" option */}
                  <button
                    onClick={requireAuth(focusChat)}
                    className="w-full text-left rounded-xl border-2 border-dashed border-gray-200 px-4 py-3.5 transition-all duration-200 hover:border-brand-300 hover:bg-brand-50/30"
                  >
                    <div className="flex items-center gap-2">
                      <MessageCircle className="h-4 w-4 text-brand-400" />
                      <p className="text-sm font-medium text-brand-600">{t("questionnaire.somethingDifferent.label")}</p>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5 ml-6">{t("questionnaire.somethingDifferent.description")}</p>
                  </button>
                </div>
              </div>
            )}

            {/* Step 1: Goal */}
            {step === 1 && situation && (
              <div className="flex-1 animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">{t("questionnaire.step.goal.title")}</h2>
                <p className="text-sm text-gray-500 mb-6">{t("questionnaire.step.goal.subtitle")}</p>
                <div className="space-y-2.5">
                  {GOAL_OPTIONS[situation].map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => { setGoal(opt.value); setCompanions([]); }}
                      className={cn(
                        "w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all duration-200",
                        goal === opt.value
                          ? "border-brand-500 bg-brand-50 shadow-sm"
                          : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                      )}
                    >
                      <p className={cn("text-sm font-medium", goal === opt.value ? "text-brand-700" : "text-gray-900")}>{t(opt.labelKey)}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{t(opt.descriptionKey)}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 2: Companion filings (conditional) */}
            {hasCompanionStep && step === 2 && (
              <div className="flex-1 animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">{t("questionnaire.step.companions.title")}</h2>
                <p className="text-sm text-gray-500 mb-6">{t("questionnaire.step.companions.subtitle")}</p>
                <div className="space-y-2.5">
                  {availableCompanions.map(opt => {
                    const selected = companions.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        onClick={() => {
                          setCompanions(prev =>
                            selected ? prev.filter(c => c !== opt.value) : [...prev, opt.value]
                          );
                        }}
                        className={cn(
                          "w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all duration-200",
                          selected
                            ? "border-brand-500 bg-brand-50 shadow-sm"
                            : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className={cn("text-sm font-medium", selected ? "text-brand-700" : "text-gray-900")}>{t(opt.labelKey)}</p>
                            <p className="text-xs text-gray-500 mt-0.5">{t(opt.descriptionKey)}</p>
                          </div>
                          {selected && <Check className="h-4 w-4 text-brand-500" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Familiarity step */}
            {step === familiarityStep && (
              <div className="flex-1 animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">{t("questionnaire.step.familiarity.title")}</h2>
                <p className="text-sm text-gray-500 mb-6">{t("questionnaire.step.familiarity.subtitle")}</p>
                <div className="space-y-2.5">
                  <button
                    onClick={() => setFamiliarity("first_time")}
                    className={cn(
                      "w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all duration-200",
                      familiarity === "first_time"
                        ? "border-brand-500 bg-brand-50 shadow-sm"
                        : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                    )}
                  >
                    <p className={cn("text-sm font-medium", familiarity === "first_time" ? "text-brand-700" : "text-gray-900")}>{t("questionnaire.familiarity.first_time.label")}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{t("questionnaire.familiarity.first_time.description")}</p>
                  </button>
                  <button
                    onClick={() => setFamiliarity("done_before")}
                    className={cn(
                      "w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all duration-200",
                      familiarity === "done_before"
                        ? "border-brand-500 bg-brand-50 shadow-sm"
                        : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                    )}
                  >
                    <p className={cn("text-sm font-medium", familiarity === "done_before" ? "text-brand-700" : "text-gray-900")}>{t("questionnaire.familiarity.done_before.label")}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{t("questionnaire.familiarity.done_before.description")}</p>
                  </button>
                </div>
              </div>
            )}

            {/* Beginner: Current immigration status */}
            {isBeginner && step === currentStatusStep && (
              <div className="flex-1 animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">{t("questionnaire.step.currentStatus.title")}</h2>
                <p className="text-sm text-gray-500 mb-6">{t("questionnaire.step.currentStatus.subtitle")}</p>
                <div className="space-y-2.5">
                  {CURRENT_STATUS_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setCurrentStatus(opt.value)}
                      className={cn(
                        "w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all duration-200",
                        currentStatus === opt.value
                          ? "border-brand-500 bg-brand-50 shadow-sm"
                          : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                      )}
                    >
                      <p className={cn("text-sm font-medium", currentStatus === opt.value ? "text-brand-700" : "text-gray-900")}>{t(opt.labelKey)}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Beginner: Form familiarity */}
            {isBeginner && step === formFamiliarityStep && (
              <div className="flex-1 animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">
                  {t("questionnaire.step.formFamiliarity.title", { form: primaryFilingType ? FILING_TYPES.find(f => f.id === primaryFilingType)?.form ?? primaryFilingType : "" })}
                </h2>
                <p className="text-sm text-gray-500 mb-6">{t("questionnaire.step.formFamiliarity.subtitle")}</p>
                <div className="space-y-2.5">
                  {FORM_FAMILIARITY_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setFormFamiliarityAnswer(opt.value)}
                      className={cn(
                        "w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all duration-200",
                        formFamiliarityAnswer === opt.value
                          ? "border-brand-500 bg-brand-50 shadow-sm"
                          : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                      )}
                    >
                      <p className={cn("text-sm font-medium", formFamiliarityAnswer === opt.value ? "text-brand-700" : "text-gray-900")}>{t(opt.labelKey)}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{t(opt.descriptionKey)}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Beginner: Guidance level */}
            {isBeginner && step === guidanceLevelStep && (
              <div className="flex-1 animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">{t("questionnaire.step.guidance.title")}</h2>
                <p className="text-sm text-gray-500 mb-6">{t("questionnaire.step.guidance.subtitle")}</p>
                <div className="space-y-2.5">
                  {GUIDANCE_LEVEL_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setGuidanceLevel(opt.value)}
                      className={cn(
                        "w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all duration-200",
                        guidanceLevel === opt.value
                          ? "border-brand-500 bg-brand-50 shadow-sm"
                          : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                      )}
                    >
                      <p className={cn("text-sm font-medium", guidanceLevel === opt.value ? "text-brand-700" : "text-gray-900")}>{t(opt.labelKey)}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{t(opt.descriptionKey)}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Confirmation step */}
            {step === confirmStep && (
              <div className="flex-1 animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">{t("questionnaire.step.confirm.title")}</h2>
                <p className="text-sm text-gray-500 mb-6">{t("questionnaire.step.confirm.subtitle")}</p>
                {(() => {
                  const summary = getSummary();
                  return (
                    <div className="space-y-4">
                      <div className="rounded-xl bg-gray-50 border border-gray-100 p-4 space-y-3">
                        <div>
                          <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{t("questionnaire.summary.youToldUs")}</p>
                          <p className="text-sm text-gray-900 mt-0.5">{summary.sitLabel}</p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{t("questionnaire.summary.whatYouNeed")}</p>
                          <p className="text-sm text-gray-900 mt-0.5">{summary.goalLabel}</p>
                        </div>
                        {summary.companionLabels.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{t("questionnaire.summary.also")}</p>
                            {summary.companionLabels.map((label, i) => (
                              <p key={i} className="text-sm text-gray-900 mt-0.5">{label}</p>
                            ))}
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{t("questionnaire.summary.howWellHelp")}</p>
                          <p className="text-sm text-gray-900 mt-0.5">{summary.modeLabel}</p>
                        </div>
                        {isBeginner && summary.statusLabel && (
                          <div>
                            <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{t("questionnaire.summary.currentStatus")}</p>
                            <p className="text-sm text-gray-900 mt-0.5">{summary.statusLabel}</p>
                          </div>
                        )}
                        {isBeginner && summary.guidanceLabel && (
                          <div>
                            <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{t("questionnaire.summary.guidanceLevel")}</p>
                            <p className="text-sm text-gray-900 mt-0.5">{summary.guidanceLabel}</p>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 text-center">
                        {isBeginner
                          ? t("questionnaire.summary.nextBeginner")
                          : t("questionnaire.summary.nextExpert")}
                      </p>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
              {step > 0 ? (
                <button
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-700 transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {t("questionnaire.nav.back")}
                </button>
              ) : onSkip ? (
                <button
                  onClick={requireAuth(onSkip)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:shadow-lg transition-all duration-200"
                >
                  {t("questionnaire.nav.skipOnboarding")}
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-3">
                {step === confirmStep ? (
                  <button
                    onClick={handleComplete}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md hover:shadow-lg transition-all duration-200"
                  >
                    {t("questionnaire.nav.getStarted")}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    onClick={handleNext}
                    disabled={!canAdvance()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
                  >
                    {t("questionnaire.nav.continue")}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
