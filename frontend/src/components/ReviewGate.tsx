"use client";

import { useState, useEffect } from "react";
import {
  X,
  CheckCircle,
  AlertTriangle,
  Loader2,
  ShieldCheck,
  ArrowLeft,
  FileText,
  Database,
  User,
  Cpu,
  Clock,
  Camera,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { t } from "@/lib/i18n";
import type { Step } from "@/lib/hooks/useFilingManager";

interface ReviewField {
  label: string;
  value: string;
  confidence: number;
  source: "pdf" | "memory" | "user" | "inference";
  sourceDetail: string;
  editable?: boolean;
}

interface ReviewSection {
  name: string;
  confidence: number;
  fields: ReviewField[];
}

interface AuditEntry {
  time: string;
  action: string;
  detail: string;
}

interface ReviewGateProps {
  filingId?: string;
  filingType: string;
  filingForm: string;
  overallConfidence: number;
  steps: Step[];
  onApprove: () => void;
  onReject: () => void;
  onClose: () => void;
}

const SOURCE_CONFIG = {
  pdf: { label: "PDF", icon: FileText, color: "bg-[#2e8540]/10 text-[#2e8540] border-[#2e8540]/20" },
  memory: { label: "MEM", icon: Database, color: "bg-brand-50 text-brand-600 border-brand-200" },
  user: { label: "USR", icon: User, color: "bg-gray-100 text-gray-600 border-gray-200" },
  inference: { label: "INF", icon: Cpu, color: "bg-[#e5a000]/10 text-[#8a6d3b] border-[#e5a000]/30" },
};

function ProvenanceTag({ source, detail }: { source: ReviewField["source"]; detail: string }) {
  const config = SOURCE_CONFIG[source];
  const Icon = config.icon;
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium", config.color)}
      title={detail}
    >
      <Icon className="h-2.5 w-2.5" />
      {config.label}
    </span>
  );
}

function generateReviewSections(): ReviewSection[] {
  return [
    {
      name: "Petitioner Information",
      confidence: 99,
      fields: [
        { label: "Employer Name", value: "Acme Corp", confidence: 99, source: "memory", sourceDetail: "Retrieved from Supermemory profile" },
        { label: "EIN", value: "12-3456789", confidence: 99, source: "memory", sourceDetail: "Retrieved from Supermemory profile" },
        { label: "Address", value: "123 Main St, San Francisco, CA 94102", confidence: 98, source: "memory", sourceDetail: "Retrieved from Supermemory profile" },
        { label: "Phone", value: "(415) 555-0100", confidence: 97, source: "memory", sourceDetail: "Retrieved from Supermemory profile" },
      ],
    },
    {
      name: "Beneficiary Information",
      confidence: 94,
      fields: [
        { label: "Full Name", value: "John A. Doe", confidence: 99, source: "pdf", sourceDetail: "Extracted from passport-scan.pdf, page 1" },
        { label: "Date of Birth", value: "March 15, 1990", confidence: 99, source: "pdf", sourceDetail: "Extracted from passport-scan.pdf, page 1" },
        { label: "Passport #", value: "X12345678", confidence: 98, source: "pdf", sourceDetail: "Extracted from passport-scan.pdf, page 1" },
        { label: "Country of Birth", value: "India", confidence: 99, source: "memory", sourceDetail: "Retrieved from Supermemory profile" },
        { label: "I-94 Number", value: "", confidence: 0, source: "user", sourceDetail: "Missing — user must provide", editable: true },
      ],
    },
    {
      name: "Employment Details",
      confidence: 97,
      fields: [
        { label: "Job Title", value: "Senior Software Engineer", confidence: 99, source: "memory", sourceDetail: "Retrieved from Supermemory profile" },
        { label: "SOC Code", value: "15-1256.00", confidence: 95, source: "inference", sourceDetail: "AI inference from job title — verify this value" },
        { label: "Annual Salary", value: "$185,000", confidence: 99, source: "pdf", sourceDetail: "Extracted from employment-letter.pdf" },
        { label: "Start Date", value: "October 1, 2026", confidence: 98, source: "memory", sourceDetail: "Retrieved from Supermemory profile" },
      ],
    },
  ];
}

function generateAuditTrail(): AuditEntry[] {
  return [
    { time: "12:04:03", action: "Memory Load", detail: "Loaded 47 facts from Supermemory profile" },
    { time: "12:04:05", action: "Navigation", detail: "Navigated to uscis.gov/i-129" },
    { time: "12:04:07", action: "Screenshot", detail: "Checkpoint captured: portal_loaded.png" },
    { time: "12:04:08", action: "Field Fill", detail: "Employer Name = \"Acme Corp\" [source: Supermemory]" },
    { time: "12:04:09", action: "Field Fill", detail: "EIN = \"12-3456789\" [source: Supermemory]" },
    { time: "12:04:10", action: "Verify", detail: "Re-read DOM — all petitioner fields match expected values" },
    { time: "12:04:11", action: "Screenshot", detail: "Checkpoint captured: petitioner_complete.png" },
    { time: "12:04:14", action: "Field Fill", detail: "Full Name = \"John A. Doe\" [source: passport-scan.pdf]" },
    { time: "12:04:16", action: "Field Fill", detail: "Passport # = \"X12345678\" [source: passport-scan.pdf]" },
    { time: "12:04:18", action: "Flag", detail: "I-94 Number missing — escalated for user input" },
    { time: "12:04:19", action: "Verify", detail: "Re-read DOM — beneficiary fields verified (1 missing)" },
    { time: "12:04:20", action: "Screenshot", detail: "Checkpoint captured: beneficiary_partial.png" },
    { time: "12:04:22", action: "Complete", detail: "All fillable fields complete — paused for human review" },
  ];
}

export function ReviewGate({
  filingId,
  filingType,
  filingForm,
  overallConfidence,
  onApprove,
  onReject,
  onClose,
}: ReviewGateProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [showAudit, setShowAudit] = useState(false);
  const [sections, setSections] = useState<ReviewSection[]>(generateReviewSections());

  // Fetch real review data from backend when filingId is available
  useEffect(() => {
    if (!filingId) return;
    fetch(`/api/agent/filing-review/${filingId}`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        const backendFields = Array.isArray(data?.fields) ? data.fields : [];
        if (backendFields.length > 0) {
          const filledCount = backendFields.filter((f: { status?: string }) => f.status === "filled").length;
          const confidence = Math.round((filledCount / backendFields.length) * 100);
          const extractedSection: ReviewSection = {
            name: "Extracted Fields",
            confidence,
            fields: backendFields.map((f: { name: string; value?: string; status?: string }) => ({
              label: f.name,
              value: f.value ?? "",
              confidence: f.status === "filled" ? 95 : 0,
              source: f.status === "filled" ? "memory" : "user",
              sourceDetail: f.status === "filled"
                ? "Recovered from browser session output"
                : "Missing value - user input required",
              editable: f.status !== "filled",
            })),
          };
          setSections([extractedSection]);
          return;
        }

        const formSections = Array.isArray(data?.form_sections)
          ? data.form_sections
          : Array.isArray(data?.review_data?.form_sections)
            ? data.review_data.form_sections
            : [];
        if (formSections.length > 0) {
          const backendSections: ReviewSection[] = formSections.map((s: { name: string; fields?: Array<{ label: string; value?: string; confidence?: number; source?: string; source_detail?: string }> }) => ({
            name: s.name,
            confidence: 90,
            fields: s.fields?.map((f: { label: string; value?: string; confidence?: number; source?: string; source_detail?: string }) => ({
              label: f.label,
              value: f.value ?? "",
              confidence: f.confidence ?? 0,
              source: (f.source as ReviewField["source"]) ?? "user",
              sourceDetail: f.source_detail ?? "",
              editable: !f.value,
            })) ?? [],
          }));
          if (backendSections.length > 0) setSections(backendSections);
        }
      })
      .catch(() => { /* fallback to demo data already set */ });
  }, [filingId]);

  const auditTrail = generateAuditTrail();

  const handleApprove = async () => {
    setSubmitting(true);
    await new Promise(r => setTimeout(r, 1500));
    setSubmitting(false);
    setSubmitted(true);
    setTimeout(() => {
      onApprove();
    }, 2000);
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 animate-fade-in">
        <div className="bg-white rounded-xl p-8 max-w-sm text-center animate-scale-in">
          <div className="h-16 w-16 rounded-full bg-[#2e8540]/10 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="h-8 w-8 text-[#2e8540]" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-1">Packet Draft Complete</h2>
          <p className="text-sm text-gray-600">
            Your {filingType} ({filingForm}) packet has been compiled and is ready for your final review before submission.
          </p>
          <p className="text-xs text-gray-400 mt-3">
            This tool does not submit forms to USCIS on your behalf.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 animate-fade-in">
      <div className="w-full max-w-4xl bg-white rounded-t-xl shadow-2xl flex flex-col max-h-[90vh] animate-slide-up-full">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Review: {filingType} Filing ({filingForm})
            </h2>
            <div className="flex items-center gap-3 mt-1">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className={cn(
                  "h-4 w-4",
                  overallConfidence >= 90 ? "text-[#2e8540]" : "text-[#e5a000]"
                )} />
                <span className="text-sm text-gray-600">
                  Confidence: <span className="font-semibold">{overallConfidence}%</span>
                </span>
              </div>
              <span className="text-gray-300">|</span>
              <button
                onClick={() => setShowAudit(!showAudit)}
                className="flex items-center gap-1 text-sm text-brand-400 hover:text-brand-500 font-medium"
              >
                <Clock className="h-3.5 w-3.5" />
                {showAudit ? "Hide" : "Show"} Audit Trail
              </button>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Provenance Legend */}
          <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex items-center gap-4 flex-wrap">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Sources:</span>
            {Object.entries(SOURCE_CONFIG).map(([key, config]) => {
              const Icon = config.icon;
              return (
                <span key={key} className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium", config.color)}>
                  <Icon className="h-3 w-3" />
                  {key === "pdf" ? "Extracted from PDF" : key === "memory" ? "From profile memory" : key === "user" ? "User-entered" : "AI inference (verify)"}
                </span>
              );
            })}
          </div>

          {/* Audit Trail (collapsible) */}
          {showAudit && (
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Audit Trail</h3>
              <div className="space-y-1 max-h-48 overflow-y-auto font-mono text-xs">
                {auditTrail.map((entry, i) => (
                  <div key={i} className="flex items-start gap-3 py-1">
                    <span className="text-gray-400 tabular-nums flex-shrink-0">{entry.time}</span>
                    <span className={cn(
                      "flex-shrink-0 w-20 font-semibold",
                      entry.action === "Flag" ? "text-[#e5a000]" :
                      entry.action === "Screenshot" ? "text-purple-600" :
                      entry.action === "Verify" ? "text-[#2e8540]" :
                      "text-gray-600"
                    )}>
                      {entry.action === "Screenshot" && <Camera className="h-3 w-3 inline mr-1" />}
                      {entry.action}
                    </span>
                    <span className="text-gray-700">{entry.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sections */}
          <div className="px-6 py-4 space-y-6">
            {sections.map((section, si) => (
              <div key={si} className="animate-slide-up" style={{ animationDelay: `${si * 80}ms` }}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-gray-900">{section.name}</h3>
                  <span className={cn(
                    "text-xs font-semibold tabular-nums px-2 py-0.5 rounded-md border",
                    section.confidence >= 90
                      ? "bg-[#2e8540]/10 text-[#2e8540] border-[#2e8540]/20"
                      : "bg-[#e5a000]/10 text-[#8a6d3b] border-[#e5a000]/30"
                  )}>
                    {section.confidence}% confidence
                  </span>
                </div>
                <div className="border border-gray-200 rounded-lg overflow-hidden divide-y divide-gray-100">
                  {section.fields.map((field, fi) => {
                    const isMissing = !field.value;
                    const isEditing = editingField === `${si}-${fi}`;

                    return (
                      <div
                        key={fi}
                        className={cn(
                          "flex items-center justify-between px-4 py-3 text-sm transition-colors",
                          isMissing && "bg-[#fef3cd]/50",
                          !isMissing && "hover:bg-gray-50"
                        )}
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          {isMissing ? (
                            <AlertTriangle className="h-4 w-4 text-[#e5a000] flex-shrink-0" />
                          ) : (
                            <CheckCircle className="h-4 w-4 text-[#2e8540] flex-shrink-0" />
                          )}
                          <span className="text-gray-600 w-36 flex-shrink-0 text-sm font-medium">{field.label}</span>
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                className="text-sm border border-brand-400 rounded-md px-2 py-1.5 focus:ring-2 focus:ring-brand-100 outline-none"
                                autoFocus
                              />
                              <button
                                onClick={() => setEditingField(null)}
                                className="text-sm text-brand-500 font-medium hover:text-brand-600"
                              >
                                Save
                              </button>
                            </div>
                          ) : isMissing ? (
                            <button
                              onClick={() => { setEditingField(`${si}-${fi}`); setEditValue(""); }}
                              className="text-sm text-brand-400 hover:text-brand-500 font-medium"
                            >
                              Click to add
                            </button>
                          ) : (
                            <span className="text-gray-900 font-mono text-sm">{field.value}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                          <ProvenanceTag source={field.source} detail={field.sourceDetail} />
                          {field.confidence > 0 && (
                            <span className={cn(
                              "text-xs font-semibold tabular-nums",
                              field.confidence >= 90 ? "text-[#2e8540]" : "text-[#e5a000]"
                            )}>
                              {field.confidence}%
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex-shrink-0 bg-gray-50">
          <label className="flex items-start gap-2.5 mb-4 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-400"
            />
            <span className="text-sm text-gray-700 leading-relaxed">
              I confirm that the information above is accurate to the best of my knowledge.
              I understand that <strong>this tool is not a law firm</strong>, does not provide legal advice,
              and <strong>does not submit forms to USCIS on my behalf</strong>.
            </span>
          </label>

          <div className="flex items-center justify-between">
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-md px-2 py-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <div className="flex items-center gap-3">
              <button
                onClick={onReject}
                className="rounded-md border border-[#d63e04]/30 px-4 py-2 text-sm font-medium text-[#d63e04] hover:bg-[#d63e04]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d63e04]/50"
              >
                Request Revisions
              </button>
              <button
                onClick={handleApprove}
                disabled={!confirmed || submitting}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2",
                  confirmed && !submitting
                    ? "bg-brand-500 text-white hover:bg-brand-600"
                    : "bg-gray-200 text-gray-400 cursor-not-allowed"
                )}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Compiling packet...
                  </>
                ) : (
                  "Approve Packet"
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
