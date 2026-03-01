"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFilingManager } from "@/lib/hooks/useFilingManager";
import { useUserProfile } from "@/lib/hooks/useUserProfile";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { Locale } from "@/lib/i18n";

interface UserData {
  name: string;
  email: string;
  language: string;
}

export interface BeginnerOnboarding {
  isBeginner: boolean;
  currentStage: "documents" | "information" | "ready";
  currentStatus?: string;
  formFamiliarity?: string;
  guidanceLevel?: string;
  documentsComplete: boolean;
  informationComplete: boolean;
}

interface AppContextValue {
  // User
  user: UserData | null;
  hydrated: boolean;
  handleLogin: (data: UserData) => Promise<void>;
  handleLogout: () => void;
  requireAuth: <T extends unknown[]>(fn: (...args: T) => void) => (...args: T) => void;

  // Questionnaire
  questionnaireDone: boolean;
  setQuestionnaireDone: (v: boolean) => void;

  // Beginner onboarding
  beginnerOnboarding: BeginnerOnboarding | null;
  setBeginnerOnboarding: (v: BeginnerOnboarding | null) => void;

  // Modals
  showLogin: boolean;
  setShowLogin: (v: boolean) => void;
  showProfile: boolean;
  setShowProfile: (v: boolean) => void;

  // Filing manager (full hook return)
  fm: ReturnType<typeof useFilingManager>;

  // User profile
  profile: ReturnType<typeof useUserProfile>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserData | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [questionnaireDone, setQuestionnaireDone] = useState(false);
  const [beginnerOnboarding, setBeginnerOnboardingRaw] = useState<BeginnerOnboarding | null>(null);
  const { setLocale } = useLanguage();

  const setBeginnerOnboarding = useCallback((v: BeginnerOnboarding | null) => {
    setBeginnerOnboardingRaw(v);
    if (v) {
      localStorage.setItem("immifile_beginner_onboarding", JSON.stringify(v));
    } else {
      localStorage.removeItem("immifile_beginner_onboarding");
    }
  }, []);

  // Hydrate user + questionnaire state from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem("immifile_user");
    if (stored) {
      const parsed = JSON.parse(stored) as UserData;
      setUser(parsed);
      if (parsed.language && parsed.language !== "en") {
        setLocale(parsed.language as Locale);
      }
    }
    setQuestionnaireDone(localStorage.getItem("immifile_questionnaire_done") === "true");
    const storedBeginner = localStorage.getItem("immifile_beginner_onboarding");
    if (storedBeginner) {
      try { setBeginnerOnboardingRaw(JSON.parse(storedBeginner)); } catch { /* ignore */ }
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = useCallback(async (data: UserData) => {
    localStorage.setItem("immifile_user", JSON.stringify(data));
    setUser(data);
    setShowLogin(false);
    if (data.language && data.language !== "en") {
      setLocale(data.language as Locale);
    }
    try {
      await fetch("/api/agent/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } catch {
      // Agent service may not be running yet
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem("immifile_user");
    localStorage.removeItem("immifile_questionnaire_done");
    localStorage.removeItem("immifile_beginner_onboarding");
    setUser(null);
    setQuestionnaireDone(false);
    setBeginnerOnboardingRaw(null);
    router.push("/home");
  }, [router]);

  const requireAuth = useCallback(<T extends unknown[]>(fn: (...args: T) => void) => {
    return (...args: T) => {
      if (!user) {
        setShowLogin(true);
        return;
      }
      fn(...args);
    };
  }, [user]);

  const fm = useFilingManager(user?.email ?? "");
  const profile = useUserProfile(user?.email ?? "");

  // Auto-redirect to /workspace when a filing is created/selected
  // Skip if beginner is still in the preparation flow
  useEffect(() => {
    if (fm.currentFiling?._id) {
      if (beginnerOnboarding?.isBeginner && beginnerOnboarding.currentStage !== "ready") {
        return; // Let beginner flow control navigation
      }
      router.push("/workspace");
    }
    // Only trigger on filing ID changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fm.currentFiling?._id]);

  return (
    <AppContext.Provider
      value={{
        user,
        hydrated,
        handleLogin,
        handleLogout,
        requireAuth,
        questionnaireDone,
        setQuestionnaireDone,
        beginnerOnboarding,
        setBeginnerOnboarding,
        showLogin,
        setShowLogin,
        showProfile,
        setShowProfile,
        fm,
        profile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
