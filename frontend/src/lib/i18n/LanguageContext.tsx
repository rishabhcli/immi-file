"use client";

import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from "react";
import { t as translate, detectLanguage, getLanguageName, type Locale } from "./index";

interface LanguageContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string>) => string;
  /** Brief auto-dismiss toast after auto-switch (locale that was switched to) */
  switchedToLocale: Locale | null;
  undoLanguageSwitch: () => void;
  dismissSwitchToast: () => void;
  detectAndSwitch: (text: string) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const STORAGE_KEY = "immifile_locale";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [switchedToLocale, setSwitchedTo] = useState<Locale | null>(null);
  const previousLocaleRef = useRef<Locale>("en");
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocaleState(stored as Locale);
      previousLocaleRef.current = stored as Locale;
    }
  }, []);

  // Keep <html lang> in sync
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    localStorage.setItem(STORAGE_KEY, newLocale);
    // Also persist to user profile in localStorage
    try {
      const raw = localStorage.getItem("immifile_user");
      if (raw) {
        const user = JSON.parse(raw);
        user.language = newLocale;
        localStorage.setItem("immifile_user", JSON.stringify(user));
      }
    } catch { /* noop */ }
  }, []);

  const tFn = useCallback(
    (key: string, vars?: Record<string, string>) => translate(key, locale, vars),
    [locale]
  );

  const detectAndSwitch = useCallback(
    (text: string) => {
      const detected = detectLanguage(text);
      if (detected && detected !== locale) {
        previousLocaleRef.current = locale;
        setLocale(detected);
        setSwitchedTo(detected);
        // Auto-dismiss toast after 5 seconds
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setSwitchedTo(null), 5000);
      }
    },
    [locale, setLocale]
  );

  const undoLanguageSwitch = useCallback(() => {
    setLocale(previousLocaleRef.current);
    setSwitchedTo(null);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, [setLocale]);

  const dismissSwitchToast = useCallback(() => {
    setSwitchedTo(null);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  return (
    <LanguageContext.Provider
      value={{
        locale,
        setLocale,
        t: tFn,
        switchedToLocale,
        undoLanguageSwitch,
        dismissSwitchToast,
        detectAndSwitch,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}

export { getLanguageName };
export type { Locale };
