"use client";

import { formatDate } from "@/lib/utils";
import {
  FileText,
  Mail,
  Bot,
  CheckCircle,
  AlertCircle,
  Globe,
} from "lucide-react";

interface Activity {
  action: string;
  detail: string;
  timestamp: number;
}

interface ActivityFeedProps {
  activities: Activity[];
}

const actionIcons: Record<string, typeof FileText> = {
  filing_created: FileText,
  email_sent: Mail,
  agent_action: Bot,
  form_filled: CheckCircle,
  error: AlertCircle,
  browser_navigation: Globe,
};

const actionStyles: Record<string, string> = {
  filing_created: "bg-brand-100 text-brand-600",
  email_sent: "bg-purple-100 text-purple-600",
  agent_action: "bg-blue-100 text-blue-600",
  form_filled: "bg-emerald-100 text-emerald-600",
  error: "bg-red-100 text-red-600",
  browser_navigation: "bg-teal-100 text-teal-600",
};

export function ActivityFeed({ activities }: ActivityFeedProps) {
  return (
    <div className="flow-root">
      <ul className="-mb-8">
        {activities.map((activity, i) => {
          const Icon =
            actionIcons[activity.action] ??
            actionIcons[
              Object.keys(actionIcons).find((k) =>
                activity.action.includes(k)
              ) ?? ""
            ] ??
            Bot;
          const style =
            actionStyles[activity.action] ??
            actionStyles[
              Object.keys(actionStyles).find((k) =>
                activity.action.includes(k)
              ) ?? ""
            ] ??
            "bg-gray-100 text-gray-600";
          const isLast = i === activities.length - 1;

          return (
            <li key={i} className="animate-slide-up" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="relative pb-6">
                {!isLast && (
                  <span
                    className="absolute left-4 top-4 -ml-px h-full w-0.5 bg-gray-100"
                    aria-hidden="true"
                  />
                )}
                <div className="relative flex space-x-3">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full ${style}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex min-w-0 flex-1 justify-between space-x-4">
                    <div>
                      <p className="text-sm text-gray-900 leading-relaxed">{activity.detail}</p>
                    </div>
                    <div className="whitespace-nowrap text-right text-xs text-gray-400">
                      {formatDate(activity.timestamp)}
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
