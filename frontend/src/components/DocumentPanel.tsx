"use client";

import { useState, useRef, useCallback } from "react";
import {
  Upload,
  Plus,
  AlertTriangle,
  CheckCircle,
  FileText,
  X,
  ClipboardCheck,
  Shield,
  Loader2,
} from "lucide-react";
import { cn, getFilingTypeDetails } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { AgentMode } from "@/lib/hooks/useFilingManager";

interface DocumentPanelProps {
  missingDocs: { name: string; required: boolean }[];
  pendingApprovals: { label: string; section?: string }[];
  agentMode: AgentMode;
  onOpenReview: () => void;
  filingType?: string;
  onUpload?: (file: File, docType: string) => Promise<{ success: boolean; extracted?: string }>;
}

interface UploadedFile {
  name: string;
  size: number;
  type: string;
  status: "uploading" | "processed" | "error";
  file?: File;
}

/** Guess document type from filename keywords. */
function guessDocType(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.includes("passport")) return "passport";
  if (lower.includes("i-94") || lower.includes("i94")) return "i94";
  if (lower.includes("employment") || lower.includes("offer")) return "employment_letter";
  if (lower.includes("pay") && lower.includes("stub")) return "pay_stub";
  if (lower.includes("birth") && lower.includes("cert")) return "birth_certificate";
  if (lower.includes("marriage")) return "marriage_certificate";
  if (lower.includes("diploma") || lower.includes("degree")) return "diploma";
  if (lower.includes("tax") || lower.includes("w-2") || lower.includes("w2")) return "tax_document";
  if (lower.includes("photo") || lower.includes("headshot")) return "photo";
  return "other";
}

export function DocumentPanel({
  missingDocs,
  agentMode,
  onOpenReview,
  filingType,
  onUpload,
}: DocumentPanelProps) {
  const { t } = useLanguage();
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Contextual docs: if a filing type is selected, show its specific required docs
  const filingDetails = filingType ? getFilingTypeDetails(filingType) : undefined;
  const contextualDocs = filingDetails
    ? filingDetails.requiredDocs.map(name => ({ name, required: true }))
    : missingDocs;
  const hasMissingDocs = contextualDocs.length > 0;

  // Check if every required doc has a matching uploaded file
  const allDocsUploaded = hasMissingDocs && uploadedFiles.length > 0 && contextualDocs.every(doc => {
    const docNorm = doc.name.toLowerCase().replace(/[\/\-\s]/g, '');
    return uploadedFiles.some(f => {
      const fname = f.name.toLowerCase().replace(/[\/\-_\s\.]/g, '');
      return fname.includes(docNorm) || docNorm.includes(fname.replace(/pdf|jpg|jpeg|png/g, ''));
    });
  });

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    addFiles(files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    addFiles(files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const addFiles = useCallback((files: File[]) => {
    const startIndex = uploadedFiles.length;
    const newFiles: UploadedFile[] = files.map((f) => ({
      name: f.name,
      size: f.size,
      type: f.type,
      status: onUpload ? "uploading" as const : "processed" as const,
      file: f,
    }));
    setUploadedFiles((prev) => [...prev, ...newFiles]);

    // If onUpload is provided, call the API for each file
    if (onUpload) {
      files.forEach((file, i) => {
        const docType = guessDocType(file.name);
        const fileIndex = startIndex + i;
        onUpload(file, docType).then((result) => {
          setUploadedFiles((prev) =>
            prev.map((f, idx) =>
              idx === fileIndex
                ? { ...f, status: result.success ? "processed" : "error" }
                : f
            )
          );
        });
      });
    }
  }, [onUpload, uploadedFiles.length]);

  const removeFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <aside className="w-full lg:w-80 border-l border-gray-200 bg-white flex flex-col flex-shrink-0 h-full overflow-hidden">
      <div className="px-4 pt-4 pb-3 border-b border-gray-100 flex-shrink-0">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          {t("mc.documents")}{filingType ? ` — ${filingType}` : ''}
        </h2>
      </div>

      {/* Required docs checklist */}
      {hasMissingDocs && (
        <div className="px-4 py-3 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-1.5 mb-2">
            {allDocsUploaded ? (
              <>
                <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                <span className="text-xs font-semibold text-emerald-700">
                  {t("docs.allRequiredProvided")}
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                <span className="text-xs font-semibold text-gray-700">
                  {t("docs.required", { count: String(contextualDocs.length) })}
                </span>
              </>
            )}
          </div>
          <div className="space-y-1.5">
            {contextualDocs.map((doc, i) => {
              const docNorm = doc.name.toLowerCase().replace(/[\/\-\s]/g, '');
              const isUploaded = uploadedFiles.some(f => {
                const fname = f.name.toLowerCase().replace(/[\/\-_\s\.]/g, '');
                return fname.includes(docNorm) || docNorm.includes(fname.replace(/pdf|jpg|jpeg|png/g, ''));
              });
              return (
                <div
                  key={i}
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-2.5 py-1.5",
                    isUploaded
                      ? "border-emerald-100 bg-emerald-50/50"
                      : "border-amber-100 bg-amber-50/50"
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    {isUploaded ? (
                      <CheckCircle className="h-3 w-3 text-emerald-500 flex-shrink-0" />
                    ) : (
                      <AlertTriangle className="h-3 w-3 text-amber-500 flex-shrink-0" />
                    )}
                    <span className={cn("text-xs", isUploaded ? "text-emerald-800" : "text-amber-800")}>{doc.name}</span>
                  </div>
                  {!isUploaded && (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-medium text-brand-600 hover:text-brand-700"
                    >
                      {t("docs.upload")}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!hasMissingDocs && (
        <div className="px-4 py-3 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 rounded-lg px-2.5 py-1.5">
            <CheckCircle className="h-3 w-3" />
            {t("docs.allRequiredProvided")}
          </div>
        </div>
      )}

      {/* Large drag-and-drop zone — fills remaining space */}
      <div className="flex-1 flex flex-col px-3 py-3 overflow-y-auto">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-xl transition-all duration-200 cursor-pointer min-h-[180px]",
            isDragging
              ? "border-brand-400 bg-brand-50/50"
              : "border-gray-200 hover:border-brand-300 hover:bg-brand-50/20"
          )}
        >
          <Upload className={cn("h-8 w-8 mb-3", isDragging ? "text-brand-400" : "text-gray-300")} />
          <p className="text-sm font-medium text-gray-500">{t("docs.dropHere")}</p>
          <p className="text-xs text-gray-400 mt-1">{t("docs.dropFormats")}</p>
          <label
            onClick={(e) => e.stopPropagation()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("docs.browseFiles")}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>
        </div>

        {/* Uploaded files list */}
        {uploadedFiles.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-xs font-semibold text-gray-500">
              {t("docs.uploaded", { count: String(uploadedFiles.length) })}
            </p>
            {uploadedFiles.map((file, i) => (
              <div
                key={i}
                className={cn(
                  "flex items-center justify-between rounded-lg border px-2.5 py-2 animate-slide-up",
                  file.status === "uploading" && "border-blue-200 bg-blue-50/50",
                  file.status === "processed" && "border-emerald-200 bg-emerald-50/50",
                  file.status === "error" && "border-red-200 bg-red-50/50",
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {file.status === "uploading" ? (
                    <Loader2 className="h-3.5 w-3.5 text-blue-500 animate-spin flex-shrink-0" />
                  ) : file.status === "processed" ? (
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-red-500 flex-shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs text-gray-800 font-medium truncate">{file.name}</p>
                    <p className="text-[11px] text-gray-400">{formatSize(file.size)}</p>
                  </div>
                </div>
                <button
                  onClick={() => removeFile(i)}
                  className="text-gray-400 hover:text-red-500 p-0.5 flex-shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review CTA */}
      {agentMode === "complete" && (
        <div className="p-4 border-t border-gray-100 flex-shrink-0">
          <button
            onClick={onOpenReview}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 hover:bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:shadow-md transition-shadow"
          >
            <ClipboardCheck className="h-4 w-4" />
            {t("docs.reviewApprove")}
          </button>
        </div>
      )}

      {/* Trust footer */}
      <div className="p-4 border-t border-gray-200 flex-shrink-0">
        <div className="flex items-center gap-1.5 text-xs text-gray-400">
          <Shield className="h-3 w-3" />
          <span>{t("docs.encryptionNotice")}</span>
        </div>
      </div>
    </aside>
  );
}
