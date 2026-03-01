"use client";

import { useState, useCallback } from "react";
import { Upload, FileText, X, CheckCircle } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface UploadedDoc {
  name: string;
  type: string;
  status: "uploading" | "processing" | "ready" | "error";
}

interface DocumentUploadProps {
  onUpload: (files: File[]) => void;
}

const DOC_TYPES = [
  "Passport",
  "I-94",
  "Employment Letter",
  "Pay Stubs",
  "Tax Returns",
  "Birth Certificate",
  "Marriage Certificate",
  "Previous Visa",
  "Degree/Diploma",
  "Other",
];

export function DocumentUpload({ onUpload }: DocumentUploadProps) {
  const [docs, setDocs] = useState<UploadedDoc[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const { t } = useLanguage();

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) {
        const newDocs = files.map((f) => ({
          name: f.name,
          type: "Other",
          status: "ready" as const,
        }));
        setDocs((prev) => [...prev, ...newDocs]);
        onUpload(files);
      }
    },
    [onUpload]
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) {
      const newDocs = files.map((f) => ({
        name: f.name,
        type: "Other",
        status: "ready" as const,
      }));
      setDocs((prev) => [...prev, ...newDocs]);
      onUpload(files);
    }
  };

  const removeDoc = (index: number) => {
    setDocs((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-xl p-6 text-center transition-all duration-200 ${
          isDragging
            ? "border-brand-400 bg-brand-50/50 shadow-[inset_0_0_20px_rgba(79,70,229,0.08)]"
            : "border-gray-300 hover:border-brand-300 hover:bg-brand-50/20"
        }`}
      >
        <div className="h-12 w-12 rounded-xl bg-brand-50 flex items-center justify-center mx-auto mb-3">
          <Upload className="h-6 w-6 text-brand-500" />
        </div>
        <p className="text-sm text-gray-600">
          {t("docs.dragDrop")}{" "}
          <label className="text-brand-600 cursor-pointer hover:text-brand-700 font-medium">
            {t("docs.browse")}
            <input
              type="file"
              multiple
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              onChange={handleFileSelect}
            />
          </label>
        </p>
        <p className="text-xs text-gray-400 mt-1">{t("docs.sizeLimit")}</p>
      </div>

      {/* Uploaded Documents */}
      {docs.length > 0 && (
        <div className="space-y-2">
          {docs.map((doc, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 hover:bg-gray-50 hover:border-gray-200 transition-all duration-200 animate-slide-up"
            >
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-gray-400" />
                <span className="text-sm text-gray-700">{doc.name}</span>
                <select
                  value={doc.type}
                  onChange={(e) => {
                    const updated = [...docs];
                    updated[i].type = e.target.value;
                    setDocs(updated);
                  }}
                  className="text-xs border border-gray-200 rounded-md px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-300"
                >
                  {DOC_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                {doc.status === "ready" && (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                )}
                <button
                  onClick={() => removeDoc(i)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-gray-500">{t("docs.aiProcessing")}</p>
    </div>
  );
}
