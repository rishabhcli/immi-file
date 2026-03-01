"use client";

import { useRouter } from "next/navigation";
import { Questionnaire } from "@/components/Questionnaire";
import { useApp } from "@/lib/context/AppContext";

export default function HomePage() {
  const router = useRouter();
  const { fm, setBeginnerOnboarding } = useApp();

  return (
    <Questionnaire
      onSkip={() => router.push("/workspace")}
      onComplete={(result) => {
        for (const type of result.filingTypes) {
          fm.handleCreateFiling(type);
        }
        fm.handleToggleMode(result.uiMode);
        fm.handleToggleAutonomous(true);

        if (result.isBeginner) {
          setBeginnerOnboarding({
            isBeginner: true,
            currentStage: "documents",
            currentStatus: result.currentStatus,
            formFamiliarity: result.formFamiliarity,
            guidanceLevel: result.guidanceLevel,
            documentsComplete: false,
            informationComplete: false,
          });
          router.push("/prepare");
        } else {
          router.push("/workspace");
        }
      }}
    />
  );
}
