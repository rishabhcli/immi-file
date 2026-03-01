"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Bot, Volume2, Loader2, LogOut, User, UserCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { ComplianceBanner } from "./LanguageSwitchBanner";
import type { Message } from "@/lib/hooks/useFilingManager";

interface LoginData {
  name: string;
  email: string;
  language: string;
}

interface ChatPanelProps {
  userName: string;
  userEmail: string;
  isLoggedIn: boolean;
  messages: Message[];
  isLoading: boolean;
  onSendMessage: (msg: string) => void;
  onLogin: (data: LoginData) => void;
  onLogout: () => void;
  onOpenProfile?: () => void;
  onRequestAuth?: () => void;
}

const SUGGESTION_KEYS = [
  "chat.suggestion.docs",
  "chat.suggestion.status",
  "chat.suggestion.start",
  "chat.suggestion.translate",
] as const;

export function ChatPanel({
  userName,
  userEmail,
  isLoggedIn,
  messages,
  isLoading,
  onSendMessage,
  onLogout,
  onOpenProfile,
  onRequestAuth,
}: ChatPanelProps) {
  const { t, detectAndSwitch } = useLanguage();
  const [input, setInput] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastDetectedAssistantRef = useRef<string>("");

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, isLoading, scrollToBottom]);

  useEffect(() => {
    const latestAssistant = [...messages].reverse().find((msg) => msg.role === "assistant");
    if (!latestAssistant) return;

    const signature = `${latestAssistant.timestamp}:${latestAssistant.content}`;
    if (signature === lastDetectedAssistantRef.current) return;
    lastDetectedAssistantRef.current = signature;

    detectAndSwitch(latestAssistant.content);
  }, [messages, detectAndSwitch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput("");
    onSendMessage(trimmed);
  };

  const handleSpeak = async (text: string) => {
    if (isSpeaking) {
      audioRef.current?.pause();
      setIsSpeaking(false);
      return;
    }
    try {
      setIsSpeaking(true);
      const res = await fetch("/api/agent/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => { setIsSpeaking(false); URL.revokeObjectURL(url); };
        audio.play();
      } else { setIsSpeaking(false); }
    } catch { setIsSpeaking(false); }
  };

  // Pre-auth: locked chat preview — clicking anywhere triggers sign-in
  if (!isLoggedIn) {
    return (
      <aside
        className="w-full md:w-80 border-r border-gray-200 bg-white flex flex-col flex-shrink-0 h-full cursor-pointer"
        onClick={onRequestAuth}
      >
        {/* Header placeholder */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-gray-100">
          <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
            <Bot className="h-4 w-4 text-gray-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900">{t("chat.title")}</p>
            <p className="text-xs text-gray-400">{t("chat.signIn")}</p>
          </div>
        </div>

        {/* Locked chat area */}
        <div className="flex-1 flex flex-col items-center justify-center px-4 opacity-40 select-none">
          <div className="h-12 w-12 rounded-xl bg-brand-100 flex items-center justify-center mb-3">
            <Bot className="h-6 w-6 text-brand-600" />
          </div>
          <p className="text-sm font-medium text-gray-500 mb-1">{t("chat.title")}</p>
          <p className="text-xs text-gray-400 text-center mb-4">{t("chat.emptyState")}</p>
          <div className="space-y-1.5 w-full max-w-[220px]">
            {SUGGESTION_KEYS.slice(0, 2).map((key, i) => (
              <div
                key={i}
                className="text-xs text-gray-400 px-3 py-2 rounded-lg border border-gray-100 bg-gray-50"
              >
                {t(key)}
              </div>
            ))}
          </div>
        </div>

        {/* Locked input */}
        <div className="p-3 border-t border-gray-100">
          <div className="flex items-center gap-2 rounded-xl bg-gray-50 border border-gray-200 px-3 py-2 opacity-50">
            <span className="flex-1 text-sm text-gray-400">{t("chat.placeholder")}</span>
            <Send className="h-3.5 w-3.5 text-gray-300" />
          </div>
        </div>
      </aside>
    );
  }

  // Post-auth: full chat UI
  const initials = userName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <aside className="w-full md:w-80 border-r border-gray-200 bg-white flex flex-col flex-shrink-0 h-full">
      {/* User header */}
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-gray-100">
        <div className="h-8 w-8 rounded-full bg-brand-600 flex items-center justify-center flex-shrink-0">
          <span className="text-xs font-semibold text-white">{initials}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{userName}</p>
          <p className="text-xs text-gray-400 truncate">{userEmail}</p>
        </div>
        {onOpenProfile && (
          <button onClick={onOpenProfile} title={t("profile.title")} className="text-gray-400 hover:text-brand-500 p-1">
            <UserCircle className="h-3.5 w-3.5" />
          </button>
        )}
        <button onClick={onLogout} title={t("auth.logout")} className="text-gray-400 hover:text-gray-600 p-1">
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>

      <ComplianceBanner />

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {messages.length === 0 && !isLoading && (
          <div className="text-center py-8 animate-fade-in">
            <div className="h-10 w-10 rounded-xl bg-brand-100 flex items-center justify-center mx-auto mb-3">
              <Bot className="h-5 w-5 text-brand-600" />
            </div>
            <p className="text-sm font-medium text-gray-900 mb-1">{t("chat.title")}</p>
            <p className="text-xs text-gray-400 mb-4">{t("chat.emptyState")}</p>
            <div className="space-y-1.5">
              {SUGGESTION_KEYS.map((key, i) => (
                <button
                  key={i}
                  onClick={() => onSendMessage(t(key))}
                  className="block w-full text-left text-xs text-gray-600 px-3 py-2 rounded-lg border border-gray-100 hover:bg-brand-50 hover:border-brand-200 hover:text-brand-700 transition-colors"
                >
                  {t(key)}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={cn(
              "flex gap-2 animate-slide-up",
              msg.role === "user" ? "justify-end" : "justify-start"
            )}
            style={{ animationDelay: `${Math.min(i * 50, 300)}ms` }}
          >
            {msg.role === "assistant" && (
              <div className="flex-shrink-0 h-6 w-6 rounded-full bg-brand-100 flex items-center justify-center mt-0.5">
                <Bot className="h-3 w-3 text-brand-600" />
              </div>
            )}
            <div className={cn(
              "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
              msg.role === "user"
                ? "bg-brand-500 text-white"
                : "bg-gray-50 border border-gray-100 text-gray-800"
            )}>
              <div className={cn(
                "prose prose-sm max-w-none whitespace-pre-wrap leading-relaxed text-[13px] prose-p:my-1 prose-ul:my-1 prose-li:my-0.5 prose-headings:my-2 prose-code:text-[12px] prose-pre:my-2",
                msg.role === "user"
                  ? "prose-invert"
                  : "prose-strong:text-brand-700"
              )}>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {msg.content}
                </ReactMarkdown>
              </div>
              {msg.role === "assistant" && (
                <button
                  onClick={() => handleSpeak(msg.content)}
                  className="mt-1 text-gray-400 hover:text-brand-500"
                >
                  {isSpeaking ? <Loader2 className="h-3 w-3 animate-spin" /> : <Volume2 className="h-3 w-3" />}
                </button>
              )}
            </div>
            {msg.role === "user" && (
              <div className="flex-shrink-0 h-6 w-6 rounded-full bg-gray-200 flex items-center justify-center mt-0.5">
                <User className="h-3 w-3 text-gray-500" />
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-2 animate-slide-up">
            <div className="flex-shrink-0 h-6 w-6 rounded-full bg-brand-100 flex items-center justify-center">
              <Bot className="h-3 w-3 text-brand-600" />
            </div>
            <div className="bg-gray-50 border border-gray-100 rounded-2xl px-3 py-2.5">
              <div className="flex gap-1">
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-gray-400" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-gray-400" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-gray-400" />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-gray-100">
        <div className="flex items-center gap-2 rounded-xl bg-gray-50 border border-gray-200 px-3 py-2 focus-within:border-brand-300 focus-within:ring-2 focus-within:ring-brand-100 transition-all">
          <input
            type="text"
            value={input}
            onChange={(e) => {
              const nextValue = e.target.value;
              setInput(nextValue);
              detectAndSwitch(nextValue);
            }}
            placeholder={t("chat.placeholder")}
            className="flex-1 bg-transparent text-sm text-gray-900 placeholder:text-gray-400 outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className={cn(
              "rounded-lg p-1.5 transition-all",
              input.trim() && !isLoading
                ? "bg-brand-500 text-white shadow-sm"
                : "text-gray-300"
            )}
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
}
