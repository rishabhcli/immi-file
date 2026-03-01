"use client";

import { useState, useEffect } from "react";

export interface ProfileFact {
  category: "personal" | "identity" | "employment" | "immigration" | "family";
  field: string;
  value: string;
  raw: string;
}

const CATEGORY_PATTERNS: [RegExp, ProfileFact["category"]][] = [
  [/^user\s*name/i, "personal"],
  [/^user\s*email/i, "personal"],
  [/^preferred\s*language/i, "personal"],
  [/^phone/i, "personal"],
  [/^address/i, "personal"],
  [/^date\s*of\s*birth/i, "personal"],
  [/passport/i, "identity"],
  [/a[-\s]?number/i, "identity"],
  [/ssn|social\s*security/i, "identity"],
  [/i[-\s]?94/i, "identity"],
  [/driver/i, "identity"],
  [/employ/i, "employment"],
  [/company/i, "employment"],
  [/ein/i, "employment"],
  [/salary|wage|pay/i, "employment"],
  [/job\s*title/i, "employment"],
  [/visa|immigration|filing|form\s*data|status|h[-\s]?1|h[-\s]?4|i[-\s]?\d{3}/i, "immigration"],
  [/spouse|marriage|child|parent|family|dependent/i, "family"],
];

function parseFact(raw: string): ProfileFact {
  // Format: "Field name: value" or "Immigration form data - H-1B - field: value"
  let field = raw;
  let value = "";
  let category: ProfileFact["category"] = "personal";

  const formDataMatch = raw.match(/^Immigration form data\s*-\s*([^-]+)\s*-\s*(.+?):\s*(.+)$/i);
  if (formDataMatch) {
    field = `${formDataMatch[1].trim()} - ${formDataMatch[2].trim()}`;
    value = formDataMatch[3].trim();
    category = "immigration";
  } else {
    const colonIdx = raw.indexOf(":");
    if (colonIdx > 0) {
      field = raw.substring(0, colonIdx).trim();
      value = raw.substring(colonIdx + 1).trim();
    }
  }

  // Determine category from field name
  for (const [pattern, cat] of CATEGORY_PATTERNS) {
    if (pattern.test(field) || pattern.test(raw)) {
      category = cat;
      break;
    }
  }

  return { category, field, value, raw };
}

export function useUserProfile(email: string) {
  const [facts, setFacts] = useState<ProfileFact[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!email) return;

    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);

    fetch(`/api/agent/user-profile/${encodeURIComponent(email)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const rawFacts: string[] = data.facts ?? data.memories ?? [];
        setFacts(rawFacts.map(parseFact));
      })
      .catch(() => {
        // Agent service may not be available
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [email]);

  const getFieldValue = (name: string): string | undefined => {
    const lower = name.toLowerCase();
    return facts.find((f) => f.field.toLowerCase().includes(lower))?.value;
  };

  const isFieldPrefilled = (name: string): boolean => {
    return getFieldValue(name) !== undefined;
  };

  // Completion: rough estimate based on key fields
  const KEY_FIELDS = ["name", "email", "language", "passport", "address", "employer", "visa"];
  const filledCount = KEY_FIELDS.filter((k) => isFieldPrefilled(k)).length;
  const completion = Math.round((filledCount / KEY_FIELDS.length) * 100);

  return {
    facts,
    loading,
    getFieldValue,
    isFieldPrefilled,
    completion,
  };
}
