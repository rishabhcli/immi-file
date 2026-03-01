"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { MapPin, Phone, Globe } from "lucide-react";

interface Office {
  name: string;
  address: string;
  phone: string;
  languages: string[];
  caseTypes: string[];
}

const USCIS_OFFICES: Office[] = [
  {
    name: "USCIS San Francisco Field Office",
    address: "630 Sansome St, San Francisco, CA 94111",
    phone: "(800) 375-5283",
    languages: ["English", "Spanish", "Chinese"],
    caseTypes: ["H-1B", "H-4", "I-485", "I-765", "I-131"],
  },
  {
    name: "USCIS Los Angeles Field Office",
    address: "300 N Los Angeles St, Los Angeles, CA 90012",
    phone: "(800) 375-5283",
    languages: ["English", "Spanish", "Korean", "Tagalog"],
    caseTypes: ["H-1B", "H-4", "I-130", "I-485", "I-765", "I-131"],
  },
  {
    name: "USCIS New York City Field Office",
    address: "26 Federal Plaza, New York, NY 10278",
    phone: "(800) 375-5283",
    languages: ["English", "Spanish", "Chinese", "Hindi"],
    caseTypes: ["H-1B", "H-4", "I-130", "I-485", "I-765", "I-131"],
  },
  {
    name: "USCIS Houston Field Office",
    address: "126 Northpoint Dr, Houston, TX 77060",
    phone: "(800) 375-5283",
    languages: ["English", "Spanish", "Vietnamese"],
    caseTypes: ["H-1B", "I-130", "I-485", "I-765"],
  },
  {
    name: "USCIS Chicago Field Office",
    address: "101 W Congress Pkwy, Chicago, IL 60605",
    phone: "(800) 375-5283",
    languages: ["English", "Spanish", "Polish"],
    caseTypes: ["H-1B", "H-4", "I-130", "I-485", "I-765", "I-131"],
  },
];

interface RepresentativeMatchProps {
  caseType?: string;
  userLanguage?: string;
}

export function RepresentativeMatch({ caseType, userLanguage }: RepresentativeMatchProps) {
  const { t } = useLanguage();

  // Simple matching: find offices that handle this case type
  const matched = USCIS_OFFICES.filter(
    (o) => !caseType || o.caseTypes.includes(caseType)
  ).sort((a, b) => {
    // Prefer offices that support the user's language
    const langName = userLanguage ?? "English";
    const aLang = a.languages.some((l) => l.toLowerCase().includes(langName.toLowerCase())) ? 1 : 0;
    const bLang = b.languages.some((l) => l.toLowerCase().includes(langName.toLowerCase())) ? 1 : 0;
    return bLang - aLang;
  });

  const best = matched[0];
  if (!best) return null;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
      <h4 className="text-sm font-medium text-gray-900">{t("scheduler.repMatch")}</h4>

      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <MapPin className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-gray-900">{best.name}</p>
            <p className="text-xs text-gray-500">{best.address}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Phone className="h-4 w-4 text-gray-400 flex-shrink-0" />
          <p className="text-xs text-gray-600">{best.phone}</p>
        </div>

        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-gray-400 flex-shrink-0" />
          <div className="flex flex-wrap gap-1">
            {best.languages.map((lang) => (
              <span
                key={lang}
                className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
              >
                {lang}
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="text-xs text-amber-700 bg-amber-50 rounded-md p-2">
        {t("scheduler.disclaimer")}
      </p>
    </div>
  );
}
