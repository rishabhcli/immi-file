"use client";

import { useState } from "react";

interface UserOnboardingProps {
  onComplete: (data: { name: string; email: string; language: string }) => void;
}

const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "zh", name: "Chinese (Mandarin)" },
  { code: "hi", name: "Hindi" },
  { code: "pt", name: "Portuguese" },
  { code: "ko", name: "Korean" },
  { code: "ja", name: "Japanese" },
  { code: "tl", name: "Tagalog" },
  { code: "vi", name: "Vietnamese" },
  { code: "fr", name: "French" },
];

export function UserOnboarding({ onComplete }: UserOnboardingProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [language, setLanguage] = useState("en");
  const [legalAck, setLegalAck] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name && email && legalAck) {
      onComplete({ name, email, language });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            ImmiFile Agent
          </h1>
          <p className="mt-2 text-gray-600">
            AI-powered immigration document filing assistant
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl shadow-xl p-8 space-y-5"
        >
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Full Legal Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="As it appears on your passport"
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Preferred Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={legalAck}
              onChange={(e) => setLegalAck(e.target.checked)}
              className="mt-0.5 rounded border-gray-300"
              required
            />
            <span className="text-xs text-gray-600">
              I understand that ImmiFile is a clerical filing assistant, not a law
              firm or licensed immigration practitioner. It does not provide legal
              advice or recommend visa types. I will consult a qualified
              immigration attorney for legal guidance.
            </span>
          </label>

          <button
            type="submit"
            disabled={!legalAck}
            className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Get Started
          </button>

          <p className="text-xs text-gray-500 text-center">
            Your information is stored securely and used only for filing your
            immigration documents.
          </p>
        </form>

        <div className="mt-6 text-center text-xs text-gray-500">
          PII-safe processing &middot; Not legal advice
        </div>
      </div>
    </div>
  );
}
