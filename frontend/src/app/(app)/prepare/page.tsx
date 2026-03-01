"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { BeginnerFlow } from "@/components/BeginnerFlow";
import { useApp } from "@/lib/context/AppContext";

export default function PreparePage() {
  const router = useRouter();
  const { beginnerOnboarding, hydrated } = useApp();

  // Guard: redirect to workspace if not a beginner
  useEffect(() => {
    if (hydrated && !beginnerOnboarding?.isBeginner) {
      router.push("/workspace");
    }
  }, [hydrated, beginnerOnboarding, router]);

  if (!hydrated || !beginnerOnboarding?.isBeginner) {
    return <div className="flex-1 bg-[var(--surface-bg)]" />;
  }

  return (
    <BeginnerFlow
      onComplete={() => {
        router.push("/workspace");
      }}
    />
  );
}
