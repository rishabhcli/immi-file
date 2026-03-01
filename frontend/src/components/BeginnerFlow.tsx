"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Check, CheckCircle, ChevronRight, FileText, User, Rocket, Info, DollarSign, Clock, MessageCircle, Send, Upload, Loader2, AlertTriangle, Plus } from "lucide-react";
import { cn, getFilingTypeDetails, BEGINNER_DOC_TIPS } from "@/lib/utils";
import { useApp } from "@/lib/context/AppContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { t } from "@/lib/i18n";

type Stage = "documents" | "information" | "ready";

const STAGES: { key: Stage; labelKey: string; icon: React.ElementType }[] = [
  { key: "documents", labelKey: "beginner.stage.documents", icon: FileText },
  { key: "information", labelKey: "beginner.stage.information", icon: User },
  { key: "ready", labelKey: "beginner.stage.ready", icon: Rocket },
];

interface InfoSection {
  key: string;
  labelKey: string;
  fields: { key: string; type?: string }[];
}

const INFO_SECTIONS: InfoSection[] = [
  {
    key: "basic",
    labelKey: "beginner.section.basic",
    fields: [
      { key: "fullName" },
      { key: "dateOfBirth", type: "date" },
      { key: "countryOfBirth" },
      { key: "currentAddress" },
      { key: "phone" },
      { key: "email", type: "email" },
    ],
  },
  {
    key: "immigration",
    labelKey: "beginner.section.immigration",
    fields: [
      { key: "aNumber" },
      { key: "visaType" },
      { key: "lastEntryDate", type: "date" },
      { key: "i94Number" },
    ],
  },
  {
    key: "employment",
    labelKey: "beginner.section.employment",
    fields: [
      { key: "employer" },
      { key: "jobTitle" },
      { key: "startDate", type: "date" },
    ],
  },
  {
    key: "family",
    labelKey: "beginner.section.family",
    fields: [
      { key: "maritalStatus" },
      { key: "spouseName" },
    ],
  },
];

interface BeginnerFlowProps {
  onComplete: () => void;
}

interface ChatMsg {
  role: "user" | "assistant";
  text: string;
}

function formatPhoneInput(rawValue: string): string {
  const digits = rawValue.replace(/\D/g, "").slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function formatDateInput(rawValue: string): string {
  const digits = rawValue.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function formatANumberInput(rawValue: string): string {
  const normalized = rawValue.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const withoutPrefix = normalized.startsWith("A") ? normalized.slice(1) : normalized;
  const digits = withoutPrefix.replace(/\D/g, "").slice(0, 9);

  if (!digits) {
    return normalized.startsWith("A") ? "A-" : "";
  }

  if (digits.length <= 3) return `A-${digits}`;
  if (digits.length <= 6) return `A-${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `A-${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function formatFieldValue(fieldKey: string, fieldType: string | undefined, rawValue: string): string {
  if (fieldKey === "phone") return formatPhoneInput(rawValue);
  if (fieldType === "date") return formatDateInput(rawValue);
  if (fieldKey === "aNumber") return formatANumberInput(rawValue);
  if (fieldKey === "i94Number") return rawValue.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
  return rawValue;
}

function getFieldInputMode(fieldKey: string, fieldType: string | undefined): "numeric" | "email" | undefined {
  if (fieldKey === "phone" || fieldType === "date") return "numeric";
  if (fieldType === "email") return "email";
  return undefined;
}

function getFieldMaxLength(fieldKey: string, fieldType: string | undefined): number | undefined {
  if (fieldKey === "phone") return 14;
  if (fieldType === "date") return 10;
  if (fieldKey === "aNumber") return 13;
  if (fieldKey === "i94Number") return 11;
  return undefined;
}

/** Maps backend extraction keys to form field keys. */
const EXTRACTED_FIELD_MAP: Record<string, string> = {
  full_name: "fullName",
  date_of_birth: "dateOfBirth",
  nationality: "countryOfBirth",
  country_of_birth: "countryOfBirth",
  address: "currentAddress",
  current_address: "currentAddress",
  phone: "phone",
  phone_number: "phone",
  email: "email",
  a_number: "aNumber",
  alien_number: "aNumber",
  visa_type: "visaType",
  current_visa_type: "visaType",
  last_entry_date: "lastEntryDate",
  i94_number: "i94Number",
  employer_name: "employer",
  employer: "employer",
  job_title: "jobTitle",
  start_date: "startDate",
  employment_start_date: "startDate",
  marital_status: "maritalStatus",
  spouse_name: "spouseName",
};

/** Convert ISO date (YYYY-MM-DD) to MM/DD/YYYY for form display. */
function isoToFormDate(value: string): string {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) return `${match[2]}/${match[3]}/${match[1]}`;
  return value;
}

/** Renders AI text with bullet points, numbered lists, bold, and line breaks. */
function FormattedMessage({ text }: { text: string }) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];
  let listType: "ul" | "ol" | null = null;

  const flushList = () => {
    if (listItems.length > 0 && listType) {
      const Tag = listType;
      elements.push(
        <Tag key={`list-${elements.length}`} className={cn("pl-4 space-y-1 my-1.5", listType === "ul" ? "list-disc" : "list-decimal")}>
          {listItems}
        </Tag>
      );
      listItems = [];
      listType = null;
    }
  };

  const formatInline = (line: string): React.ReactNode => {
    // Bold: **text** or __text__
    const parts = line.split(/(\*\*[^*]+\*\*|__[^_]+__)/g);
    return parts.map((part, i) => {
      if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) {
        return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Bullet: - item or * item
    const bulletMatch = trimmed.match(/^[-*]\s+(.+)/);
    if (bulletMatch) {
      if (listType !== "ul") flushList();
      listType = "ul";
      listItems.push(<li key={`li-${i}`}>{formatInline(bulletMatch[1])}</li>);
      continue;
    }

    // Numbered: 1. item or 1) item
    const numMatch = trimmed.match(/^\d+[.)]\s+(.+)/);
    if (numMatch) {
      if (listType !== "ol") flushList();
      listType = "ol";
      listItems.push(<li key={`li-${i}`}>{formatInline(numMatch[1])}</li>);
      continue;
    }

    flushList();

    if (!trimmed) {
      elements.push(<div key={`br-${i}`} className="h-1.5" />);
    } else {
      elements.push(<p key={`p-${i}`} className="my-0.5">{formatInline(trimmed)}</p>);
    }
  }
  flushList();

  return <div className="space-y-0.5 leading-relaxed">{elements}</div>;
}

export function BeginnerFlow({ onComplete }: BeginnerFlowProps) {
  const { fm, beginnerOnboarding, setBeginnerOnboarding, user, requireAuth } = useApp();
  const { locale, detectAndSwitch } = useLanguage();

  const [stage, setStage] = useState<Stage>(beginnerOnboarding?.currentStage ?? "documents");

  // Documents stage state
  const filingTypes = fm.filings.map((f) => f.type);
  const allDocs = Array.from(new Set(filingTypes.flatMap((type) => {
    const details = getFilingTypeDetails(type);
    return details?.requiredDocs ?? [];
  })));

  const [docStatus, setDocStatus] = useState<Record<string, "have" | "need" | null>>({});
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);

  // Information stage state
  const [activeSection, setActiveSection] = useState(0);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [savingSection, setSavingSection] = useState(false);

  // Document upload state
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; size: number; status: "uploading" | "processed" | "error" }[]>([]);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  // Track whether user has asked AI about needed docs
  const [askedAIAboutDocs, setAskedAIAboutDocs] = useState(false);

  const askAIAboutNeededDocs = useCallback(async () => {
    const neededDocs = Object.entries(docStatus)
      .filter(([, status]) => status === "need")
      .map(([name]) => name);
    if (neededDocs.length === 0) return;

    const message = neededDocs.length === 1
      ? `I don't have a ${neededDocs[0]}. How do I get one? Where can I find it, and what should I look out for?`
      : `I don't have these documents: ${neededDocs.join(" and ")}. How do I get each one? Where can I find them, and what should I look out for?`;

    setChatMessages((prev) => [...prev, { role: "user", text: message }]);
    setChatLoading(true);

    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, filingType: null, userEmail: user?.email ?? "" }),
      });
      const data = await res.json();
      const assistantText = data.response ?? t("questionnaire.chat.fallbackUnknown", locale);
      setChatMessages((prev) => [...prev, { role: "assistant", text: assistantText }]);
    } catch {
      const fallback = t("questionnaire.chat.fallbackOffline", locale);
      setChatMessages((prev) => [...prev, { role: "assistant", text: fallback }]);
    } finally {
      setChatLoading(false);
      setAskedAIAboutDocs(true);
    }
  }, [docStatus, locale, user?.email, t]);

  // Auto-fill tracking
  const [autoFilledFields, setAutoFilledFields] = useState<Set<string>>(new Set());

  // Auto-fill form fields from extracted document data
  useEffect(() => {
    const extracted = fm.extractedFields;
    if (!extracted || Object.keys(extracted).length === 0) return;

    const newAutoFilled = new Set(autoFilledFields);
    let updated = false;

    setFormData((prev) => {
      const next = { ...prev };
      for (const [backendKey, value] of Object.entries(extracted)) {
        const formKey = EXTRACTED_FIELD_MAP[backendKey] ?? backendKey;
        // Only fill empty fields (don't overwrite user input)
        if (next[formKey]) continue;

        // Find the field definition to determine type
        const fieldDef = INFO_SECTIONS.flatMap((s) => s.fields).find((f) => f.key === formKey);
        if (!fieldDef) continue;

        let formatted = value;
        // Date conversion: ISO → MM/DD/YYYY
        if (fieldDef.type === "date") {
          formatted = isoToFormDate(formatted);
          formatted = formatFieldValue(formKey, fieldDef.type, formatted);
        } else {
          formatted = formatFieldValue(formKey, fieldDef.type, formatted);
        }

        if (formatted) {
          next[formKey] = formatted;
          newAutoFilled.add(formKey);
          updated = true;
        }
      }
      return updated ? next : prev;
    });

    if (updated) {
      setAutoFilledFields(newAutoFilled);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fm.extractedFields]);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatLoading]);

  const allDocsAcknowledged = allDocs.length === 0 || allDocs.every((d) => docStatus[d] !== null && docStatus[d] !== undefined);
  const hasNeedDocs = Object.values(docStatus).some((s) => s === "need");
  // Show "Ask AI" when there are needed docs and user hasn't asked yet
  const showAskAI = hasNeedDocs && !askedAIAboutDocs;

  const updateStage = useCallback((newStage: Stage) => {
    setStage(newStage);
    if (beginnerOnboarding) {
      setBeginnerOnboarding({
        ...beginnerOnboarding,
        currentStage: newStage,
        documentsComplete: newStage !== "documents" ? true : beginnerOnboarding.documentsComplete,
        informationComplete: newStage === "ready" ? true : beginnerOnboarding.informationComplete,
      });
    }
  }, [beginnerOnboarding, setBeginnerOnboarding]);

  /** Guess document type from filename keywords. */
  const guessDocType = (fileName: string): string => {
    const lower = fileName.toLowerCase();
    if (lower.includes("passport")) return "passport";
    if (lower.includes("i-94") || lower.includes("i94")) return "i94";
    if (lower.includes("employment") || lower.includes("offer")) return "employment_letter";
    if (lower.includes("pay") && lower.includes("stub")) return "pay_stub";
    if (lower.includes("birth") && lower.includes("cert")) return "birth_certificate";
    if (lower.includes("marriage")) return "marriage_certificate";
    return "other";
  };

  const handleUploadFiles = useCallback((files: File[]) => {
    const startIndex = uploadedFiles.length;
    const newEntries = files.map((f) => ({
      name: f.name,
      size: f.size,
      status: "uploading" as const,
    }));
    setUploadedFiles((prev) => [...prev, ...newEntries]);

    files.forEach((file, i) => {
      const docType = guessDocType(file.name);
      const fileIndex = startIndex + i;
      fm.handleUploadDocument(file, docType).then((result) => {
        setUploadedFiles((prev) =>
          prev.map((f, idx) =>
            idx === fileIndex
              ? { ...f, status: result.success ? "processed" : "error" }
              : f
          )
        );
        // Auto-mark the doc as "have" if it matches a checklist item
        if (result.success) {
          const fname = file.name.toLowerCase().replace(/[\/\-_\s\.]/g, '');
          for (const doc of allDocs) {
            const docNorm = doc.toLowerCase().replace(/[\/\-\s]/g, '');
            if (fname.includes(docNorm) || docNorm.includes(fname.replace(/pdf|jpg|jpeg|png/g, ''))) {
              setDocStatus((prev) => ({ ...prev, [doc]: "have" }));
            }
          }
        }
      });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadedFiles.length, fm.handleUploadDocument, allDocs]);

  const handleSaveSection = async () => {
    setSavingSection(true);
    const section = INFO_SECTIONS[activeSection];
    const sectionData: Record<string, string> = {};
    for (const field of section.fields) {
      if (formData[field.key]) {
        sectionData[field.key] = formData[field.key];
      }
    }

    // Save section fields to memory
    try {
      await fetch("/api/agent/store-memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_email: user?.email ?? "",
          facts: Object.entries(sectionData).map(([k, v]) => `${k}: ${v}`),
        }),
      });
    } catch {
      // Agent service may not be running
    }

    // On last section, also save document statuses to memory
    if (activeSection >= INFO_SECTIONS.length - 1) {
      const docFacts: string[] = [];
      for (const [docName, status] of Object.entries(docStatus)) {
        if (status) docFacts.push(`document_${docName.replace(/\s+/g, "_").toLowerCase()}: ${status}`);
      }
      if (docFacts.length > 0) {
        try {
          await fetch("/api/agent/store-memory", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              user_email: user?.email ?? "",
              facts: docFacts,
            }),
          });
        } catch { /* noop */ }
      }
    }

    setSavingSection(false);

    if (activeSection < INFO_SECTIONS.length - 1) {
      setActiveSection(activeSection + 1);
    } else {
      updateStage("ready");
    }
  };

  const handleFinish = () => {
    if (beginnerOnboarding) {
      setBeginnerOnboarding({
        ...beginnerOnboarding,
        currentStage: "ready",
        documentsComplete: true,
        informationComplete: true,
      });
    }
    onComplete();
  };

  const handleStartFilingNow = () => {
    if (beginnerOnboarding) {
      setBeginnerOnboarding({
        ...beginnerOnboarding,
        currentStage: "ready",
        documentsComplete: true,
        informationComplete: true,
      });
    }
    // If there's a filing, start it and expand the browser
    const filing = fm.currentFiling ?? fm.filings[0];
    if (filing) {
      fm.handleStartFiling(filing._id);
      fm.setBrowserExpanded(true);
    }
    onComplete();
  };

  const handleChatSend = useCallback(async () => {
    const message = chatInput.trim();
    if (!message || chatLoading) return;

    detectAndSwitch(message);
    setChatInput("");
    setChatMessages((prev) => [...prev, { role: "user", text: message }]);
    setChatLoading(true);

    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, filingType: null, userEmail: user?.email ?? "" }),
      });
      const data = await res.json();
      const assistantText = data.response ?? t("questionnaire.chat.fallbackUnknown", locale);
      setChatMessages((prev) => [...prev, { role: "assistant", text: assistantText }]);
      detectAndSwitch(assistantText);
    } catch {
      const fallback = t("questionnaire.chat.fallbackOffline", locale);
      setChatMessages((prev) => [...prev, { role: "assistant", text: fallback }]);
    } finally {
      setChatLoading(false);
      chatInputRef.current?.focus();
    }
  }, [chatInput, chatLoading, detectAndSwitch, locale, user?.email]);

  // Cost estimate
  const totalCostEstimate = filingTypes.map((type) => {
    const details = getFilingTypeDetails(type);
    return details?.estimatedCost ?? "";
  }).filter(Boolean).join(" + ");

  const timelineEstimate = filingTypes.map((type) => {
    const details = getFilingTypeDetails(type);
    return details ? `${type}: ${details.timeline}` : "";
  }).filter(Boolean);

  return (
    <div className="flex-1 flex items-center justify-center overflow-y-auto bg-[var(--surface-bg)] py-8">
      <div className="w-full max-w-6xl mx-4">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">{t("beginner.header.title", locale)}</h1>
          <p className="text-sm text-gray-500 mt-1">{t("beginner.header.subtitle", locale)}</p>
        </div>

        {/* Progress bar */}
        <div className="flex items-center justify-center gap-2 mb-8 flex-wrap">
          {STAGES.map((s, i) => {
            const StageIcon = s.icon;
            const isActive = s.key === stage;
            const isDone = STAGES.findIndex((x) => x.key === stage) > i;
            return (
              <div key={s.key} className="flex items-center">
                <div className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all",
                  isActive ? "bg-brand-500 text-white shadow-md"
                    : isDone ? "bg-brand-100 text-brand-700"
                      : "bg-gray-100 text-gray-400"
                )}>
                  {isDone ? <Check className="h-4 w-4" /> : <StageIcon className="h-4 w-4" />}
                  {t(s.labelKey, locale)}
                </div>
                {i < STAGES.length - 1 && (
                  <ChevronRight className={cn("h-4 w-4 mx-1", isDone ? "text-brand-400" : "text-gray-300")} />
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col lg:flex-row gap-6 items-stretch">
          {/* Left: AI chat */}
          <div className="w-full lg:w-[440px] lg:flex-shrink-0 rounded-2xl border border-gray-200 bg-white shadow-lg overflow-hidden flex flex-col h-[480px] lg:h-auto">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-gray-100 bg-gray-50">
              <div className="h-8 w-8 rounded-full bg-brand-500 flex items-center justify-center">
                <MessageCircle className="h-4 w-4 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">{t("questionnaire.chat.aiAssistant", locale)}</p>
                <p className="text-xs text-gray-400">{t("questionnaire.chat.aiAssistantDesc", locale)}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {chatMessages.length === 0 && (
                <div className="text-center py-12">
                  <div className="h-12 w-12 rounded-xl bg-brand-100 flex items-center justify-center mx-auto mb-3">
                    <MessageCircle className="h-6 w-6 text-brand-500" />
                  </div>
                  <p className="text-sm font-medium text-gray-500 mb-1">{t("questionnaire.chat.notSureTitle", locale)}</p>
                  <p className="text-xs text-gray-400 max-w-[260px] mx-auto">
                    {t("questionnaire.chat.emptyLine1", locale)}
                  </p>
                  <p className="text-xs text-gray-300 mt-3 italic">
                    {t("questionnaire.chat.emptyLine2", locale)}
                  </p>
                </div>
              )}

              {chatMessages.map((message, i) => (
                <div key={`${message.role}-${i}`} className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn(
                    "max-w-[90%] rounded-xl px-3 py-2 text-sm",
                    message.role === "user" ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-800"
                  )}>
                    {message.role === "assistant" ? (
                      <FormattedMessage text={message.text} />
                    ) : (
                      message.text
                    )}
                  </div>
                </div>
              ))}

              {chatLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 rounded-xl px-3 py-2 text-sm text-gray-400">
                    {t("questionnaire.chat.thinking", locale)}
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            <div className="flex items-center gap-2 px-3 py-3 border-t border-gray-100">
              <input
                ref={chatInputRef}
                type="text"
                value={chatInput}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  setChatInput(nextValue);
                  detectAndSwitch(nextValue);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") requireAuth(handleChatSend)();
                }}
                placeholder={t("questionnaire.chat.inputPlaceholder", locale)}
                className="flex-1 text-sm bg-transparent outline-none placeholder:text-gray-400 text-gray-900"
              />
              <button
                onClick={requireAuth(handleChatSend)}
                disabled={!chatInput.trim() || chatLoading}
                className="h-8 w-8 rounded-lg bg-brand-500 hover:bg-brand-600 flex items-center justify-center text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                type="button"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right: Stage content */}
          <div className="flex-1 min-w-0 bg-white rounded-2xl shadow-lg border border-gray-100 p-6 md:p-8">
            {/* Stage 1: Documents */}
            {stage === "documents" && (
              <div className="animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">{t("beginner.docs.title", locale)}</h2>
                <p className="text-sm text-gray-500 mb-6">
                  {t("beginner.docs.subtitle", locale, { filingTypes: filingTypes.join(", ") })}
                </p>

                <div className="space-y-2.5 mb-6">
                  {allDocs.map((doc) => {
                    const tip = BEGINNER_DOC_TIPS[doc];
                    const status = docStatus[doc];
                    const isExpanded = expandedDoc === doc;
                    return (
                      <div key={doc} className="border border-gray-100 rounded-xl overflow-hidden">
                        <div className="flex items-center gap-3 px-4 py-3">
                          <button
                            onClick={() => setExpandedDoc(isExpanded ? null : doc)}
                            className="flex-1 text-left flex items-center gap-3"
                          >
                            <FileText className={cn("h-4 w-4 shrink-0", status === "have" ? "text-green-500" : status === "need" ? "text-amber-500" : "text-gray-300")} />
                            <span className={cn("text-sm font-medium", status === "have" ? "text-green-700" : "text-gray-900")}>{doc}</span>
                            {tip && <Info className="h-3.5 w-3.5 text-gray-300" />}
                          </button>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => setDocStatus((prev) => ({ ...prev, [doc]: "have" }))}
                              className={cn(
                                "px-3 py-1 rounded-lg text-xs font-medium transition-all",
                                status === "have" ? "bg-green-100 text-green-700 ring-1 ring-green-200" : "bg-gray-50 text-gray-500 hover:bg-gray-100"
                              )}
                            >
                              {t("beginner.docs.iHaveThis", locale)}
                            </button>
                            <button
                              onClick={() => {
                                setDocStatus((prev) => ({ ...prev, [doc]: "need" }));
                                setAskedAIAboutDocs(false);
                              }}
                              className={cn(
                                "px-3 py-1 rounded-lg text-xs font-medium transition-all",
                                status === "need" ? "bg-amber-100 text-amber-700 ring-1 ring-amber-200" : "bg-gray-50 text-gray-500 hover:bg-gray-100"
                              )}
                            >
                              {t("beginner.docs.iNeedThis", locale)}
                            </button>
                          </div>
                        </div>
                        {isExpanded && tip && (
                          <div className="px-4 pb-3 pt-0 border-t border-gray-50">
                            <div className="bg-brand-50 rounded-lg p-3 mt-2 space-y-1.5">
                              <p className="text-xs text-gray-700"><span className="font-semibold text-brand-700">{t("beginner.docs.whatItIs", locale)}</span> {tip.whatItIs}</p>
                              <p className="text-xs text-gray-700"><span className="font-semibold text-brand-700">{t("beginner.docs.whereToGet", locale)}</span> {tip.whereToGet}</p>
                              <p className="text-xs text-gray-700"><span className="font-semibold text-brand-700">{t("beginner.docs.tip", locale)}</span> {tip.tip}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Document upload drop zone */}
                <div className="mb-6">
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      handleUploadFiles(Array.from(e.dataTransfer.files));
                    }}
                    onClick={() => uploadInputRef.current?.click()}
                    className={cn(
                      "flex flex-col items-center justify-center border-2 border-dashed rounded-xl py-6 px-4 transition-all duration-200 cursor-pointer",
                      isDragging
                        ? "border-brand-400 bg-brand-50/50"
                        : "border-gray-200 hover:border-brand-300 hover:bg-brand-50/20"
                    )}
                  >
                    <Upload className={cn("h-6 w-6 mb-2", isDragging ? "text-brand-400" : "text-gray-300")} />
                    <p className="text-sm font-medium text-gray-500">{t("docs.dropHere", locale)}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{t("docs.dropFormats", locale)}</p>
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t("docs.browseFiles", locale)}
                      <input
                        ref={uploadInputRef}
                        type="file"
                        multiple
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => {
                          const files = e.target.files ? Array.from(e.target.files) : [];
                          handleUploadFiles(files);
                          if (uploadInputRef.current) uploadInputRef.current.value = "";
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Uploaded files list */}
                  {uploadedFiles.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {uploadedFiles.map((file, i) => (
                        <div
                          key={i}
                          className={cn(
                            "flex items-center gap-2 rounded-lg border px-3 py-2",
                            file.status === "uploading" && "border-blue-200 bg-blue-50/50",
                            file.status === "processed" && "border-emerald-200 bg-emerald-50/50",
                            file.status === "error" && "border-red-200 bg-red-50/50",
                          )}
                        >
                          {file.status === "uploading" ? (
                            <Loader2 className="h-3.5 w-3.5 text-blue-500 animate-spin flex-shrink-0" />
                          ) : file.status === "processed" ? (
                            <CheckCircle className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5 text-red-500 flex-shrink-0" />
                          )}
                          <span className="text-xs text-gray-800 font-medium truncate">{file.name}</span>
                          <span className="text-[11px] text-gray-400 ml-auto flex-shrink-0">
                            {file.size < 1024 * 1024
                              ? `${(file.size / 1024).toFixed(1)} KB`
                              : `${(file.size / (1024 * 1024)).toFixed(1)} MB`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Cost + timeline */}
                {(totalCostEstimate || timelineEstimate.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
                    {totalCostEstimate && (
                      <div className="bg-gray-50 rounded-xl p-3 flex items-start gap-2">
                        <DollarSign className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs font-medium text-gray-500">{t("beginner.docs.estimatedCost", locale)}</p>
                          <p className="text-sm text-gray-900">{totalCostEstimate}</p>
                        </div>
                      </div>
                    )}
                    {timelineEstimate.length > 0 && (
                      <div className="bg-gray-50 rounded-xl p-3 flex items-start gap-2">
                        <Clock className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs font-medium text-gray-500">{t("beginner.docs.processingTime", locale)}</p>
                          {timelineEstimate.map((te, i) => (
                            <p key={i} className="text-sm text-gray-900">{te}</p>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={() => {
                    if (showAskAI && allDocsAcknowledged) {
                      askAIAboutNeededDocs();
                    } else {
                      updateStage("information");
                    }
                  }}
                  disabled={!allDocsAcknowledged || chatLoading}
                  className={cn(
                    "w-full rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-md transition-all duration-200 disabled:cursor-not-allowed disabled:shadow-none",
                    showAskAI && allDocsAcknowledged
                      ? "bg-blue-500 hover:bg-blue-600 hover:shadow-lg disabled:opacity-60"
                      : "bg-brand-500 hover:bg-brand-600 hover:shadow-lg disabled:opacity-40"
                  )}
                >
                  {!allDocsAcknowledged
                    ? t("beginner.docs.continueToInfo", locale)
                    : showAskAI
                      ? t("beginner.docs.askAI", locale)
                      : t("beginner.docs.continueToInfo", locale)}
                </button>
                {!allDocsAcknowledged && (
                  <p className="text-xs text-gray-400 text-center mt-2">{t("beginner.docs.markEachDoc", locale)}</p>
                )}
              </div>
            )}

            {/* Stage 2: Information */}
            {stage === "information" && (
              <div className="animate-fade-in">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">{t("beginner.info.title", locale)}</h2>
                <p className="text-sm text-gray-500 mb-6">
                  {t("beginner.info.subtitle", locale)}
                </p>

                {/* Section tabs */}
                <div className="flex gap-1 mb-6 overflow-x-auto pb-1">
                  {INFO_SECTIONS.map((section, i) => (
                    <button
                      key={section.key}
                      onClick={() => setActiveSection(i)}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all",
                        i === activeSection ? "bg-brand-500 text-white"
                          : i < activeSection ? "bg-brand-100 text-brand-700"
                            : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                      )}
                    >
                      {i < activeSection && <Check className="h-3 w-3 inline mr-1" />}
                      {t(section.labelKey, locale)}
                    </button>
                  ))}
                </div>

                {/* Active section fields */}
                <div className="space-y-4 mb-6">
                  {INFO_SECTIONS[activeSection].fields.map((field) => {
                    const helperKey = `beginner.field.${field.key}.helper`;
                    const helperText = t(helperKey, locale);
                    const hasHelper = helperText !== helperKey;
                    const isAutoFilled = autoFilledFields.has(field.key);
                    return (
                      <div key={field.key}>
                        <div className="flex items-center gap-2 mb-1">
                          <label className="block text-sm font-medium text-gray-700">{t(`beginner.field.${field.key}.label`, locale)}</label>
                          {isAutoFilled && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-medium">
                              <CheckCircle className="h-2.5 w-2.5" />
                              {t("beginner.field.autoFilled", locale)}
                            </span>
                          )}
                        </div>
                        {hasHelper && <p className="text-xs text-gray-400 mb-1.5">{helperText}</p>}
                        <input
                          type={field.type === "date" ? "text" : (field.type ?? "text")}
                          value={formData[field.key] ?? ""}
                          onChange={(e) => {
                            const formatted = formatFieldValue(field.key, field.type, e.target.value);
                            setFormData((prev) => ({ ...prev, [field.key]: formatted }));
                            // Clear auto-filled indicator on user edit
                            if (isAutoFilled) {
                              setAutoFilledFields((prev) => {
                                const next = new Set(prev);
                                next.delete(field.key);
                                return next;
                              });
                            }
                          }}
                          inputMode={getFieldInputMode(field.key, field.type)}
                          maxLength={getFieldMaxLength(field.key, field.type)}
                          placeholder={t(`beginner.field.${field.key}.placeholder`, locale)}
                          className={cn(
                            "w-full rounded-xl border px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent transition-all",
                            isAutoFilled
                              ? "border-blue-200 bg-blue-50/30"
                              : "border-gray-200"
                          )}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      if (activeSection > 0) setActiveSection(activeSection - 1);
                      else updateStage("documents");
                    }}
                    className="px-5 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-all"
                  >
                    {t("beginner.info.back", locale)}
                  </button>
                  <button
                    onClick={handleSaveSection}
                    disabled={savingSection}
                    className="flex-1 rounded-xl bg-brand-500 hover:bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-60"
                  >
                    {savingSection
                      ? t("beginner.info.saving", locale)
                      : activeSection < INFO_SECTIONS.length - 1
                        ? t("beginner.info.saveContinue", locale)
                        : t("beginner.info.saveFinish", locale)}
                  </button>
                </div>
              </div>
            )}

            {/* Stage 3: Ready */}
            {stage === "ready" && (
              <div className="animate-fade-in text-center py-8">
                <div className="h-16 w-16 rounded-2xl bg-green-100 flex items-center justify-center mx-auto mb-5">
                  <Rocket className="h-8 w-8 text-green-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">{t("beginner.ready.title", locale)}</h2>
                <p className="text-sm text-gray-500 mb-8 max-w-md mx-auto">
                  {t("beginner.ready.subtitle", locale)}
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
                  <button
                    onClick={handleFinish}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 px-6 py-3 text-sm font-semibold text-gray-700 shadow-sm hover:shadow transition-all duration-200"
                  >
                    {t("beginner.ready.goToWorkspace", locale)}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    onClick={handleStartFilingNow}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-md hover:shadow-lg transition-all duration-200"
                  >
                    {t("beginner.ready.startFiling", locale)}
                    <Rocket className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
