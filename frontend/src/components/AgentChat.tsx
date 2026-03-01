"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Bot, User, Volume2, Loader2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

interface AgentChatProps {
  onSendMessage: (message: string) => void;
  messages: Message[];
  isLoading: boolean;
}

export function AgentChat({
  onSendMessage,
  messages,
  isLoading,
}: AgentChatProps) {
  const [input, setInput] = useState("");
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastDetectedAssistantRef = useRef<string>("");
  const { t, detectAndSwitch } = useLanguage();

  const handleSpeak = useCallback(async (text: string, idx: number) => {
    if (speakingIdx === idx) {
      audioRef.current?.pause();
      setSpeakingIdx(null);
      return;
    }

    setSpeakingIdx(idx);
    try {
      const res = await fetch("/api/agent/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        setSpeakingIdx(null);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        setSpeakingIdx(null);
        URL.revokeObjectURL(url);
      };
      audio.play();
    } catch {
      setSpeakingIdx(null);
    }
  }, [speakingIdx]);

  useEffect(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    });
  }, [messages]);

  useEffect(() => {
    const latestAssistant = [...messages].reverse().find((message) => message.role === "assistant");
    if (!latestAssistant) return;

    const signature = `${latestAssistant.timestamp}:${latestAssistant.content}`;
    if (signature === lastDetectedAssistantRef.current) return;
    lastDetectedAssistantRef.current = signature;

    detectAndSwitch(latestAssistant.content);
  }, [messages, detectAndSwitch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onSendMessage(input.trim());
      setInput("");
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-8 animate-fade-in">
            <div className="h-14 w-14 rounded-2xl bg-brand-100 flex items-center justify-center mx-auto mb-4">
              <Bot className="h-7 w-7 text-brand-600" />
            </div>
            <p className="text-sm text-gray-500 px-4 leading-relaxed">
              {t("chat.emptyState")}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {[
                t("chat.suggestion.start"),
                t("chat.suggestion.docs"),
                t("chat.suggestion.status"),
                t("chat.suggestion.translate"),
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => onSendMessage(suggestion)}
                  className="rounded-full border border-gray-200 bg-white px-3.5 py-2 text-xs text-gray-600 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-all duration-200 shadow-sm"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, i) => (
          <div
            key={i}
            className={`flex gap-3 animate-slide-up ${message.role === "user" ? "justify-end" : ""}`}
            style={{ animationDelay: `${Math.min(i * 50, 200)}ms` }}
          >
            {message.role === "assistant" && (
              <div className="flex-shrink-0 h-7 w-7 rounded-full bg-brand-100 flex items-center justify-center">
                <Bot className="h-4 w-4 text-brand-600" />
              </div>
            )}
            <div className="flex items-end gap-1.5">
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                  message.role === "user"
                    ? "bg-brand-500 text-white shadow-sm"
                    : "bg-white border border-gray-100 text-gray-900 shadow-sm"
                }`}
              >
                {message.content}
              </div>
              {message.role === "assistant" && (
                <button
                  onClick={() => handleSpeak(message.content, i)}
                  className="flex-shrink-0 p-1.5 rounded-full text-gray-300 hover:text-brand-600 hover:bg-brand-50 transition-all duration-200"
                  title={speakingIdx === i ? t("chat.stopReading") : t("chat.readAloud")}
                >
                  {speakingIdx === i ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
            {message.role === "user" && (
              <div className="flex-shrink-0 h-7 w-7 rounded-full bg-gray-200 flex items-center justify-center">
                <User className="h-4 w-4 text-gray-600" />
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-3 animate-fade-in">
            <div className="flex-shrink-0 h-7 w-7 rounded-full bg-brand-100 flex items-center justify-center">
              <Bot className="h-4 w-4 text-brand-600" />
            </div>
            <div className="bg-white border border-gray-100 rounded-2xl px-4 py-3 flex items-center gap-1.5 shadow-sm">
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-gray-400 inline-block" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-gray-400 inline-block" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-gray-400 inline-block" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSubmit} className="border-t border-gray-100 p-3 bg-gray-50/50">
        <div className="flex gap-2 items-end">
          <input
            type="text"
            value={input}
            onChange={(e) => {
              const nextValue = e.target.value;
              setInput(nextValue);
              detectAndSwitch(nextValue);
            }}
            placeholder={t("chat.placeholder")}
            className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm focus:border-brand-400 focus:ring-2 focus:ring-brand-100 outline-none transition-all duration-200 placeholder:text-gray-300"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="rounded-xl bg-brand-500 p-2.5 text-white hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 shadow-sm hover:shadow-md disabled:shadow-none"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
