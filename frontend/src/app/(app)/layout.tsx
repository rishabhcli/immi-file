"use client";

import { TopBar } from "@/components/TopBar";
import { LoginOverlay } from "@/components/LoginOverlay";
import { NewFilingModal } from "@/components/NewFilingModal";
import { ReviewGate } from "@/components/ReviewGate";
import { ProfilePanel } from "@/components/ProfilePanel";
import { useApp } from "@/lib/context/AppContext";
import { FILING_TYPES } from "@/lib/utils";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, hydrated, handleLogin, showLogin, setShowLogin, showProfile, setShowProfile, requireAuth, fm, profile } = useApp();

  const activeType = FILING_TYPES.find(ft => ft.id === fm.activeFilingType);

  if (!hydrated) {
    return <div className="h-screen bg-[var(--surface-bg)]" />;
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[var(--surface-bg)]">
      <TopBar
        autonomousMode={fm.autonomousMode}
        agentMode={fm.agentMode}
        launchStep={fm.launchStep}
        launchSteps={fm.launchSteps}
        uiMode={fm.uiMode}
        onToggleMode={fm.handleToggleMode}
        onToggleAutonomous={requireAuth(fm.handleToggleAutonomous)}
        onRun={requireAuth(fm.handleRunAgent)}
        onPause={fm.handlePauseAgent}
        onResume={fm.handleResumeAgent}
        onNewFiling={requireAuth(() => fm.setShowNewFiling(true))}
      />

      {children}

      {/* Login overlay */}
      {showLogin && !user && (
        <LoginOverlay
          onLogin={handleLogin}
          onClose={() => setShowLogin(false)}
        />
      )}

      {/* New Filing modal */}
      {fm.showNewFiling && (
        <NewFilingModal
          filings={fm.filings}
          onCreateFiling={fm.handleCreateFiling}
          onClose={() => fm.setShowNewFiling(false)}
        />
      )}

      {/* Review Gate */}
      {fm.showReviewGate && fm.currentFiling && (
        <ReviewGate
          filingId={fm.currentFiling._id}
          filingType={fm.activeFilingType}
          filingForm={activeType?.form ?? ""}
          overallConfidence={fm.riskData.trustScore}
          steps={fm.activeSteps}
          onApprove={() => {
            fm.handleApproveFiling(fm.currentFiling!._id);
            fm.setShowReviewGate(false);
          }}
          onReject={() => {
            fm.handleRejectFiling(fm.currentFiling!._id);
            fm.setShowReviewGate(false);
          }}
          onClose={() => fm.setShowReviewGate(false)}
        />
      )}

      {/* Profile Panel */}
      {showProfile && user && (
        <ProfilePanel
          userEmail={user.email}
          facts={profile.facts}
          onClose={() => setShowProfile(false)}
        />
      )}
    </div>
  );
}
