"use client";

import { cn, STEP_STATUS_COLORS } from "@/lib/utils";
import { CheckCircle, Circle, Loader2, XCircle } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface Step {
  name: string;
  status: "pending" | "in_progress" | "completed" | "failed" | "needs_review";
  detail?: string;
}

interface ProgressTrackerProps {
  steps: Step[];
  progress: number;
}

const StatusIcon = ({ status }: { status: Step["status"] }) => {
  switch (status) {
    case "completed":
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    case "in_progress":
      return <Loader2 className="h-5 w-5 text-brand-500 animate-spin" />;
    case "failed":
      return <XCircle className="h-5 w-5 text-red-500" />;
    default:
      return <Circle className="h-5 w-5 text-gray-300" />;
  }
};

export function ProgressTracker({ steps, progress }: ProgressTrackerProps) {
  const { t } = useLanguage();

  return (
    <div className="space-y-4">
      {/* Progress Bar */}
      <div>
        <div className="flex justify-between text-sm mb-1.5">
          <span className="font-medium text-gray-700">{t("agent.overallProgress")}</span>
          <span className="text-gray-500 tabular-nums font-semibold">{progress}%</span>
        </div>
        <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-700 ease-out",
              progress === 100
                ? "bg-[#2e8540]"
                : "bg-brand-400 progress-active"
            )}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Step List */}
      <div className="relative">
        {steps.map((step, i) => (
          <div
            key={i}
            className={cn(
              "flex items-start gap-3 rounded-lg p-2.5 transition-all duration-200 relative",
              step.status === "in_progress" && "bg-brand-50/60 ring-1 ring-brand-100"
            )}
          >
            {/* Vertical connecting line */}
            {i < steps.length - 1 && (
              <span
                className={cn(
                  "absolute left-[19px] top-8 w-0.5 h-[calc(100%-8px)]",
                  step.status === "completed" ? "bg-green-200" : "bg-gray-100"
                )}
                aria-hidden="true"
              />
            )}
            <div className="relative z-10">
              <StatusIcon status={step.status} />
            </div>
            <div className="flex-1 min-w-0">
              <p
                className={cn(
                  "text-sm font-medium",
                  STEP_STATUS_COLORS[step.status]
                )}
              >
                {step.name}
              </p>
              {step.detail && (
                <p className="text-xs text-gray-400 mt-0.5 truncate">
                  {step.detail}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
