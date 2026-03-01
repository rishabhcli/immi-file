import { en } from "./en";
import { es } from "./es";
import { zh } from "./zh";
import { hi } from "./hi";
import { pt } from "./pt";
import { ko } from "./ko";
import { ja } from "./ja";
import { tl } from "./tl";
import { vi } from "./vi";
import { fr } from "./fr";
import { beginnerTranslations } from "./beginnerTranslations";

export type Locale = "en" | "es" | "zh" | "hi" | "pt" | "ko" | "ja" | "tl" | "vi" | "fr";

export const SUPPORTED_LANGUAGES: { code: Locale; name: string }[] = [
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
  { code: "zh", name: "中文" },
  { code: "hi", name: "हिन्दी" },
  { code: "pt", name: "Português" },
  { code: "ko", name: "한국어" },
  { code: "ja", name: "日本語" },
  { code: "tl", name: "Tagalog" },
  { code: "vi", name: "Tiếng Việt" },
  { code: "fr", name: "Français" },
];

const dictionaries: Partial<Record<Locale, Record<string, string>>> = {
  en,
  es: { ...es, ...(beginnerTranslations.es ?? {}) },
  zh: { ...zh, ...(beginnerTranslations.zh ?? {}) },
  hi: { ...hi, ...(beginnerTranslations.hi ?? {}) },
  pt: { ...pt, ...(beginnerTranslations.pt ?? {}) },
  ko: { ...ko, ...(beginnerTranslations.ko ?? {}) },
  ja: { ...ja, ...(beginnerTranslations.ja ?? {}) },
  tl: { ...tl, ...(beginnerTranslations.tl ?? {}) },
  vi: { ...vi, ...(beginnerTranslations.vi ?? {}) },
  fr: { ...fr, ...(beginnerTranslations.fr ?? {}) },
};

/**
 * Translate a key to the given locale. Falls back to English.
 * Supports {variable} interpolation.
 */
export function t(key: string, locale: Locale = "en", vars?: Record<string, string>): string {
  const dict = dictionaries[locale] ?? en;
  let value = dict[key] ?? en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      value = value.replace(`{${k}}`, v);
    }
  }
  return value;
}

// --- Language Detection ---

const SCRIPT_PATTERNS: [RegExp, Locale][] = [
  [/[\u4e00-\u9fff]/, "zh"],
  [/[\u0900-\u097f]/, "hi"],
  [/[\uac00-\ud7af]/, "ko"],
  [/[\u30a0-\u30ff\u3040-\u309f]/, "ja"],
];

const WORD_TRIGGERS: [string[], Locale][] = [
  [
    ["el", "la", "los", "las", "es", "de", "en", "que", "por", "un", "una",
     "con", "para", "como", "pero", "este", "esta", "hola", "gracias",
     "tengo", "necesito", "mi", "mis", "quiero", "puedo", "tiene", "donde"],
    "es",
  ],
  [
    ["le", "la", "les", "des", "est", "un", "une", "que", "pour", "avec",
     "dans", "sur", "pas", "plus", "mon", "ma", "mes", "ce", "cette",
     "bonjour", "merci", "je", "tu", "nous", "vous", "ont", "sont"],
    "fr",
  ],
  [
    ["o", "a", "os", "as", "de", "em", "que", "por", "um", "uma",
     "com", "para", "como", "mas", "este", "esta", "obrigado",
     "tenho", "preciso", "meu", "minha", "quero", "posso", "tem"],
    "pt",
  ],
  [
    ["ang", "ng", "mga", "sa", "na", "at", "ay", "ko", "mo", "niya",
     "ito", "iyon", "siya", "kami", "tayo", "namin", "po", "opo",
     "salamat", "maganda", "kumusta", "paano", "gusto", "kailangan"],
    "tl",
  ],
  [
    ["toi", "cua", "mot", "trong", "cho", "nay", "khong", "duoc",
     "nhung", "cac", "voi", "ban", "anh", "em", "xin", "cam",
     "tha", "lam", "muon", "biet", "hoi", "chao", "da", "rat"],
    "vi",
  ],
  [
    ["the", "and", "you", "your", "please", "what", "how", "need",
     "help", "with", "can", "will", "this", "that", "my", "are"],
    "en",
  ],
];

/**
 * Detect probable language from text input.
 * Fires after 3+ tokens and returns null if confidence is too low.
 */
export function detectLanguage(text: string): Locale | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Check script-based detection first (CJK, Devanagari, Hangul, Katakana)
  for (const [pattern, locale] of SCRIPT_PATTERNS) {
    if (pattern.test(trimmed)) return locale;
  }

  // Word-based detection for Latin-script languages
  const words = trimmed
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  if (words.length < 3) return null;

  let bestLocale: Locale | null = null;
  let bestCount = 0;

  for (const [triggers, locale] of WORD_TRIGGERS) {
    const count = words.filter((w) => triggers.includes(w)).length;
    if (count > bestCount) {
      bestCount = count;
      bestLocale = locale;
    }
  }

  // Need at least 2 trigger word matches
  return bestCount >= 2 ? bestLocale : null;
}

export function getLanguageName(code: Locale): string {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.name ?? code;
}
