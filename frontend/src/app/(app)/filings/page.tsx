"use client";

import { useRouter } from "next/navigation";
import { FilingsView } from "@/components/FilingsView";
import { useApp } from "@/lib/context/AppContext";

export default function FilingsPage() {
  const router = useRouter();
  const { fm } = useApp();

  return (
    <div className="flex-1 overflow-hidden flex">
      <FilingsView
        filings={fm.filings}
        onSelectFiling={(type) => {
          fm.setActiveFilingType(type);
          router.push("/workspace");
        }}
        onCreateNew={() => fm.setShowNewFiling(true)}
        onBack={() => router.push(fm.currentFiling ? "/workspace" : "/home")}
      />
    </div>
  );
}
