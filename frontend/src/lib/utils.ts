import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 5) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

export function formatTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export const FILING_TYPES = [
  { id: "H-1B", name: "H-1B", description: "Specialty Occupation Worker", form: "I-129", url: "https://www.uscis.gov/i-129" },
  { id: "H-4", name: "H-4", description: "Dependent of H-1B Holder", form: "I-539", url: "https://www.uscis.gov/i-539" },
  { id: "I-130", name: "I-130", description: "Petition for Alien Relative", form: "I-130", url: "https://www.uscis.gov/i-130" },
  { id: "I-485", name: "I-485", description: "Adjustment of Status", form: "I-485", url: "https://www.uscis.gov/i-485" },
  { id: "I-765", name: "I-765", description: "Employment Authorization", form: "I-765", url: "https://www.uscis.gov/i-765" },
  { id: "I-765-OPT", name: "I-765 (OPT)", description: "Post-Completion OPT for F-1 Students", form: "I-765", url: "https://www.uscis.gov/i-765" },
  { id: "I-131", name: "I-131", description: "Travel Document", form: "I-131", url: "https://www.uscis.gov/i-131" },
  { id: "O-1", name: "O-1", description: "Individuals with Extraordinary Ability", form: "I-129", url: "https://www.uscis.gov/i-129" },
  { id: "EB-1", name: "EB-1", description: "Employment-Based First Preference", form: "I-140", url: "https://www.uscis.gov/i-140" },
  { id: "EB-2", name: "EB-2", description: "Employment-Based Second Preference", form: "I-140", url: "https://www.uscis.gov/i-140" },
  { id: "EB-3", name: "EB-3", description: "Employment-Based Third Preference", form: "I-140", url: "https://www.uscis.gov/i-140" },
  { id: "TN", name: "TN", description: "NAFTA Professional (Mexico/Canada)", form: "I-129", url: "https://www.uscis.gov/i-129" },
  { id: "DACA", name: "DACA", description: "Deferred Action for Childhood Arrivals", form: "I-821D", url: "https://www.uscis.gov/i-821d" },
  { id: "N-400", name: "N-400", description: "Application for Naturalization", form: "N-400", url: "https://www.uscis.gov/n-400" },
] as const;

export type FilingType = (typeof FILING_TYPES)[number]["id"];

export const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600 ring-1 ring-gray-200",
  in_progress: "bg-brand-100 text-brand-700 ring-1 ring-brand-200",
  paused_mfa: "bg-orange-50 text-orange-700 ring-1 ring-orange-200",
  paused_user: "bg-orange-50 text-orange-700 ring-1 ring-orange-200",
  pending_review: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  pending_signature: "bg-purple-50 text-purple-700 ring-1 ring-purple-200",
  approved: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
  review: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  submitted: "bg-green-50 text-green-700 ring-1 ring-green-200",
  error: "bg-red-50 text-red-700 ring-1 ring-red-200",
};

export const STEP_STATUS_COLORS: Record<string, string> = {
  pending: "text-gray-400",
  in_progress: "text-brand-500",
  completed: "text-green-500",
  failed: "text-red-500",
  needs_review: "text-amber-500",
};

/* ── Filing type details (single source of truth) ── */
export interface FilingTypeDetails {
  id: string;
  name: string;
  description: string;
  form: string;
  humanDescription: string;
  whoShouldFile: string;
  estimatedCost: string;
  timeline: string;
  requiredDocs: string[];
}

const FILING_TYPE_EXTRA: Record<string, { humanDescription: string; whoShouldFile: string; estimatedCost: string; timeline: string; requiredDocs: string[] }> = {
  "H-1B": {
    humanDescription: "For employers sponsoring a foreign worker in a specialty occupation requiring at least a bachelor's degree.",
    whoShouldFile: "Employers hiring foreign professionals",
    estimatedCost: "$1,710 – $6,460",
    timeline: "3 – 6 months (15 days premium)",
    requiredDocs: ["Passport", "I-94", "Employment Letter", "Degree/Diploma", "Pay Stubs"],
  },
  "H-4": {
    humanDescription: "For spouses and children under 21 of H-1B visa holders to live in the U.S.",
    whoShouldFile: "Dependents of H-1B holders",
    estimatedCost: "$370 – $470",
    timeline: "2 – 5 months",
    requiredDocs: ["Passport", "Marriage Certificate", "H-1B Approval Notice", "I-94"],
  },
  "I-130": {
    humanDescription: "Petition to establish a family relationship with a relative who wants to immigrate.",
    whoShouldFile: "U.S. citizens / permanent residents sponsoring family",
    estimatedCost: "$535",
    timeline: "6 – 24 months",
    requiredDocs: ["Passport", "Birth Certificate", "Marriage Certificate", "Proof of Status"],
  },
  "I-485": {
    humanDescription: "Apply to become a permanent resident (get a Green Card) while in the U.S.",
    whoShouldFile: "Those eligible to adjust status in the U.S.",
    estimatedCost: "$1,140 – $1,225",
    timeline: "8 – 14 months",
    requiredDocs: ["Passport", "Birth Certificate", "I-94", "Medical Exam (I-693)", "Photos"],
  },
  "I-765": {
    humanDescription: "Apply for an Employment Authorization Document (work permit).",
    whoShouldFile: "Those needing work authorization in the U.S.",
    estimatedCost: "$0 – $410",
    timeline: "3 – 7 months",
    requiredDocs: ["Passport", "I-94", "Photos", "Supporting Filing Receipt"],
  },
  "I-765-OPT": {
    humanDescription: "Post-completion OPT work permit for F-1 students who completed their degree and want to work in their field of study.",
    whoShouldFile: "F-1 students who completed or are about to complete their degree",
    estimatedCost: "$410",
    timeline: "3 – 5 months (30 days premium)",
    requiredDocs: ["Passport", "I-94", "Photos", "I-20 with OPT Recommendation", "Transcripts"],
  },
  "I-131": {
    humanDescription: "Apply for advance parole or a travel document to re-enter the U.S.",
    whoShouldFile: "Those needing to travel while a filing is pending",
    estimatedCost: "$0 – $575",
    timeline: "3 – 5 months",
    requiredDocs: ["Passport", "I-94", "Photos", "Pending Filing Receipt"],
  },
  "O-1": {
    humanDescription: "For individuals with extraordinary ability in sciences, arts, education, business, or athletics.",
    whoShouldFile: "Individuals with extraordinary ability/achievement",
    estimatedCost: "$1055",
    timeline: "2 – 4 months",
    requiredDocs: ["Passport", "I-94", "Awards/Publications", "Consultation Letter", "Itinerary"],
  },
  "EB-1": {
    humanDescription: "Priority workers including those with extraordinary ability, outstanding professors, or multinational managers.",
    whoShouldFile: "Priority employment-based immigrants",
    estimatedCost: "$715",
    timeline: "8 – 14 months",
    requiredDocs: ["Passport", "Evidence of Extraordinary Ability", "Employment Verification", "Letters of Recommendation"],
  },
  "EB-2": {
    humanDescription: "Professionals holding an advanced degree or its equivalent, or a person who has exceptional ability.",
    whoShouldFile: "Advanced degree professionals",
    estimatedCost: "$715",
    timeline: "10 – 24 months",
    requiredDocs: ["Passport", "Advanced Degree/Transcripts", "Employment Verification", "PERM Labor Certification"],
  },
  "EB-3": {
    humanDescription: "Skilled workers, professionals, or other workers.",
    whoShouldFile: "Skilled/Professional/Other workers",
    estimatedCost: "$715",
    timeline: "12 – 36 months",
    requiredDocs: ["Passport", "Degree/Experience Proof", "Employment Verification", "PERM Labor Certification"],
  },
  "TN": {
    humanDescription: "For Canadian and Mexican citizens to engage in business activities at a professional level.",
    whoShouldFile: "NAFTA Professionals from Canada/Mexico",
    estimatedCost: "$460",
    timeline: "1 – 3 months",
    requiredDocs: ["Canadian/Mexican Passport", "Job Offer Letter", "Degree/Credentials", "Professional License"],
  },
  "DACA": {
    humanDescription: "Request Deferred Action for Childhood Arrivals (Renewals).",
    whoShouldFile: "Current DACA recipients renewing status",
    estimatedCost: "$495",
    timeline: "4 – 8 months",
    requiredDocs: ["Current DACA Approval", "EAD Card", "Passport/ID", "Photos"],
  },
  "N-400": {
    humanDescription: "Apply for U.S. citizenship (Naturalization).",
    whoShouldFile: "Lawful Permanent Residents (Green Card holders)",
    estimatedCost: "$725",
    timeline: "8 – 12 months",
    requiredDocs: ["Green Card Copy", "State ID", "Marriage Certificate", "Tax Records"],
  },
};

/* ── Beginner document tips ── */
export interface DocTip {
  whatItIs: string;
  whereToGet: string;
  tip: string;
}

export const BEGINNER_DOC_TIPS: Record<string, DocTip> = {
  "Passport": {
    whatItIs: "Your official travel document issued by your home country.",
    whereToGet: "Your country's embassy or consulate. If expired, renew before filing.",
    tip: "USCIS needs a copy of the photo page. Make sure it's not expired.",
  },
  "I-94": {
    whatItIs: "Your arrival/departure record — proves when you entered the US.",
    whereToGet: "Download it free at i94.cbp.dhs.gov using your passport info.",
    tip: "Print the most recent one. It shows your current status and entry date.",
  },
  "Employment Letter": {
    whatItIs: "A letter from your employer confirming your job title, salary, and start date.",
    whereToGet: "Ask your HR department or manager to write one on company letterhead.",
    tip: "It should include your full name, job title, salary, and that the position is permanent/full-time.",
  },
  "Degree/Diploma": {
    whatItIs: "Your college or university degree certificate.",
    whereToGet: "Your school's registrar office. If from another country, you may need it evaluated.",
    tip: "If not in English, get a certified translation. A credential evaluation (like WES) may be required.",
  },
  "Pay Stubs": {
    whatItIs: "Recent documents showing your salary payments from your employer.",
    whereToGet: "Your employer's payroll system or HR department.",
    tip: "Usually the last 3 pay stubs are enough. They prove you're actually working and being paid.",
  },
  "Marriage Certificate": {
    whatItIs: "Official document proving you're legally married.",
    whereToGet: "The vital records office in the state/country where you got married.",
    tip: "If not in English, you'll need a certified translation.",
  },
  "Birth Certificate": {
    whatItIs: "Official document proving your identity, date, and place of birth.",
    whereToGet: "The vital records office in your country or state of birth.",
    tip: "Must be an official copy (not a photocopy). Needs certified translation if not in English.",
  },
  "Medical Exam (I-693)": {
    whatItIs: "A medical examination form completed by a USCIS-approved doctor (civil surgeon).",
    whereToGet: "Find a civil surgeon at uscis.gov/tools/find-a-civil-surgeon. Book an appointment.",
    tip: "This can take 2-4 weeks to schedule. Start early! The doctor fills out the sealed form — don't open it.",
  },
  "Photos": {
    whatItIs: "US passport-style photos (2x2 inches, white background).",
    whereToGet: "Any pharmacy (CVS, Walgreens) or photo studio. Some apps let you take them at home.",
    tip: "Follow exact USCIS photo requirements: no glasses, white background, taken within 30 days.",
  },
  "I-20 with OPT Recommendation": {
    whatItIs: "Your Form I-20 with a DSO endorsement recommending you for post-completion OPT.",
    whereToGet: "Request it from your school's international student office (DSO). They update your I-20 in SEVIS.",
    tip: "Page 2 must show the OPT recommendation with your requested start/end dates. File within 30 days of the DSO endorsement.",
  },
  "Transcripts": {
    whatItIs: "Official academic transcripts from your U.S. school.",
    whereToGet: "Your school's registrar office — order online or in person.",
    tip: "Should show your degree program, coursework, and completion status. Unofficial transcripts may be accepted but official is safer.",
  },
  "Supporting Filing Receipt": {
    whatItIs: "The receipt notice (I-797) from a related filing that supports this application.",
    whereToGet: "USCIS mails this after accepting your primary filing (like I-485).",
    tip: "Usually starts with 'IOE' or 'MSC'. Check your USCIS online account if you can't find the paper copy.",
  },
  "Pending Filing Receipt": {
    whatItIs: "Receipt notice proving you have another filing currently being processed by USCIS.",
    whereToGet: "USCIS mails this within 2-4 weeks of accepting your filing.",
    tip: "This is the I-797C notice. You need this to prove your other case is still pending.",
  },
  "H-1B Approval Notice": {
    whatItIs: "The I-797 approval notice for an H-1B petition.",
    whereToGet: "USCIS sends this to your employer after approving the H-1B petition.",
    tip: "Ask your employer's immigration attorney if you don't have a copy.",
  },
  "Proof of Status": {
    whatItIs: "Documents proving your current legal status in the US (green card, visa, etc.).",
    whereToGet: "Your green card, visa stamp, I-94, or USCIS approval notices.",
    tip: "Multiple documents may be needed. Green card holders: a copy of front and back of the card.",
  },
  "Canadian/Mexican Passport": {
    whatItIs: "Your valid passport from Canada or Mexico, required for TN visa applications.",
    whereToGet: "Your country's passport office or consulate.",
    tip: "Must be valid for the duration of your intended stay.",
  },
  "Job Offer Letter": {
    whatItIs: "A formal letter from a US employer offering you a specific position.",
    whereToGet: "Your prospective employer's HR department.",
    tip: "Should detail the job title, duties, salary, and that it qualifies as a professional role.",
  },
  "Current DACA Approval": {
    whatItIs: "Your most recent DACA approval notice from USCIS.",
    whereToGet: "Check your USCIS online account or find the original I-797 approval letter.",
    tip: "File for renewal 120-150 days before your current DACA expires.",
  },
  "EAD Card": {
    whatItIs: "Employment Authorization Document — your work permit card.",
    whereToGet: "USCIS issues this after approving your I-765 application.",
    tip: "Copy both front and back. If expired, note when it expired.",
  },
  "Green Card Copy": {
    whatItIs: "A photocopy of your Permanent Resident Card (front and back).",
    whereToGet: "Copy your physical green card.",
    tip: "Make sure the copy is clear and legible. Both sides are required.",
  },
  "State ID": {
    whatItIs: "A government-issued photo ID from your state (driver's license, state ID card).",
    whereToGet: "Your local DMV or state ID office.",
    tip: "Must be current and not expired.",
  },
  "Tax Records": {
    whatItIs: "Federal tax returns showing your income and tax compliance.",
    whereToGet: "Your tax preparer, IRS transcripts (irs.gov), or your personal records.",
    tip: "Usually the last 3-5 years of returns are needed for naturalization.",
  },
};

export function getFilingTypeDetails(id: string): FilingTypeDetails | undefined {
  const ft = FILING_TYPES.find((f) => f.id === id);
  if (!ft) return undefined;
  const extra = FILING_TYPE_EXTRA[id];
  if (!extra) return { ...ft, humanDescription: ft.description, whoShouldFile: "", estimatedCost: "", timeline: "", requiredDocs: [] };
  return { ...ft, ...extra };
}
