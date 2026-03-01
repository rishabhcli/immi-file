"use client";

import { cn } from "@/lib/utils";

interface Tab {
  id: string;
  label: string;
  badge?: string;
  badgeColor?: string;
}

interface FilingTabsProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (id: string) => void;
}

export function FilingTabs({ tabs, activeTab, onTabChange }: FilingTabsProps) {
  return (
    <div className="border-b border-gray-200">
      <nav className="-mb-px flex space-x-4 px-6" aria-label="Filing tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "whitespace-nowrap border-b-2 py-3 px-3 text-sm font-medium transition-colors",
              activeTab === tab.id
                ? "border-brand-600 text-brand-700"
                : "border-transparent text-gray-400 hover:border-gray-200 hover:text-gray-600"
            )}
          >
            {tab.label}
            {tab.badge && (
              <span
                className={cn(
                  "ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                  tab.badgeColor ?? "bg-gray-100 text-gray-600"
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}
