"""Configuration for the immigration filing agent."""

import os
from pathlib import Path
from dotenv import load_dotenv

# Single env file: .env.local at the project root
_root = Path(__file__).resolve().parent.parent
load_dotenv(_root / ".env.local")

# LLM Provider
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")

# Supermemory - Long-term user memory
SUPERMEMORY_API_KEY = os.getenv("SUPERMEMORY_API_KEY", "")
SUPERMEMORY_BASE_URL = os.getenv("SUPERMEMORY_BASE_URL", "https://api.supermemory.com")

# Laminar - Observability
LAMINAR_API_KEY = os.getenv("LMNR_PROJECT_API_KEY", "") or os.getenv("LAMINAR_API_KEY", "")

# MongoDB - Document storage + vector search
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
MONGODB_DATABASE = os.getenv("MONGODB_DATABASE", "immifile")

# AgentMail - Email communication
AGENTMAIL_API_KEY = os.getenv("AGENTMAIL_API_KEY", "")

# Dedalus Labs - Agent orchestration
DEDALUS_API_KEY = os.getenv("DEDALUS_API_KEY", "")

# Convex - Backend
CONVEX_URL = os.getenv("CONVEX_URL", "")

# Agent settings
AGENT_PORT = int(os.getenv("AGENT_PORT", "8000"))
BROWSER_HEADLESS = os.getenv("BROWSER_HEADLESS", "false").lower() == "true"

# Browser Use Cloud
BROWSER_USE_API_KEY = os.getenv("BROWSER_USE_API_KEY", "")
USE_BROWSER_CLOUD = os.getenv("USE_BROWSER_CLOUD", "true").lower() == "true"
CLOUD_TIMEOUT = int(os.getenv("BROWSER_CLOUD_TIMEOUT", "120"))

# PII protection - domains where real values are injected by Browser Use
ALLOWED_DOMAINS = [
    "uscis.gov",
    "my.uscis.gov",
    "login.gov",
    "myaccount.uscis.gov",
    "egov.uscis.gov",
]

# HUD - Agent evaluation
HUD_API_KEY = os.getenv("HUD_API_KEY", "")

# Daytona - Sandboxed execution
DAYTONA_API_KEY = os.getenv("DAYTONA_API_KEY", "")
USE_SANDBOX = os.getenv("USE_SANDBOX", "false").lower() == "true"

# MiniMax - Text-to-Speech
MINIMAX_API_KEY = os.getenv("MINIMAX_API_KEY", "")

# Mock USCIS site (for demo — avoids hitting real government portals)
USE_MOCK_USCIS = os.getenv("USE_MOCK_USCIS", "true").lower() == "true"
MOCK_USCIS_PORT = int(os.getenv("MOCK_USCIS_PORT", "8081"))
# When set, cloud browsers use this public tunnel URL instead of localhost
MOCK_USCIS_TUNNEL_URL = os.getenv("MOCK_USCIS_TUNNEL_URL", "")
MOCK_USCIS_BASE_URL = MOCK_USCIS_TUNNEL_URL or f"http://localhost:{MOCK_USCIS_PORT}"


# Immigration form configurations
FORM_CONFIGS = {
    "H-1B": {
        "form_number": "I-129",
        "url": "https://www.uscis.gov/i-129",
        "description": "Petition for a Nonimmigrant Worker",
        "human_description": "Work visa for professionals — your employer sponsors you for a specialty job that requires at least a bachelor's degree",
        "who_should_file": "You need this if: your employer is offering you a specialty occupation job AND you have at least a bachelor's degree in a relevant field.",
        "steps": [
            "Load user profile from memory",
            "Navigate to USCIS I-129 portal",
            "Fill petitioner (employer) information",
            "Fill beneficiary (worker) information",
            "Enter job details and LCA information",
            "Upload supporting documents",
            "Review all fields for accuracy",
            "Generate submission summary",
        ],
        "required_docs": [
            "passport",
            "i94",
            "employment_letter",
            "lca_approval",
            "degree",
            "resume",
            "prior_approval_notice",
            "credential_evaluation",
        ],
        "required_docs_detailed": [
            {"id": "passport", "name": "Valid Passport", "description": "Unexpired passport with photo page clearly visible", "required": True},
            {"id": "i94", "name": "I-94 Record", "description": "Your most recent arrival/departure record (get it at i94.cbp.dhs.gov)", "required": True},
            {"id": "employment_letter", "name": "Employment Offer Letter", "description": "Letter from your employer with job title, salary, start date, and duties", "required": True},
            {"id": "lca_approval", "name": "Certified LCA", "description": "Labor Condition Application certified by the Department of Labor", "required": True},
            {"id": "degree", "name": "Degree & Transcripts", "description": "Bachelor's degree or higher in a field related to the job. Foreign degrees need a credential evaluation.", "required": True},
            {"id": "resume", "name": "Resume/CV", "description": "Your current resume showing education and work history", "required": True},
            {"id": "prior_approval_notice", "name": "Prior Approval Notice", "description": "If you had a previous H-1B, include the I-797 approval notice", "required": False},
            {"id": "credential_evaluation", "name": "Credential Evaluation", "description": "Required if your degree is from outside the U.S. — an evaluation from a NACES-member agency", "required": False},
        ],
        "estimated_costs": {
            "filing_fee": 780,
            "biometric_fee": 85,
            "fraud_prevention_fee": 500,
            "acwia_fee": 1500,
            "premium_processing": 2805,
            "total_estimate": "~$2,865 (base) or ~$5,670 with premium processing",
        },
        "timeline": {
            "standard_processing": "5-8 months",
            "premium_processing": "15 business days",
            "note": "H-1B cap-subject filings require lottery selection (March registration window). Cap-exempt petitions can be filed year-round.",
        },
        "common_mistakes": [
            "Using wrong form edition (USCIS updates forms frequently)",
            "Mismatch between LCA worksite and I-129 worksite",
            "Vague job duty descriptions that don't prove specialty occupation",
            "Missing or expired Labor Condition Application",
            "Not including credential evaluation for foreign degrees",
            "Forgetting to sign the form or leaving required fields blank",
        ],
        "form_sections": [
            {"name": "Petitioner Information", "description": "Employer's company details — name, address, EIN, NAICS code"},
            {"name": "Beneficiary Information", "description": "The worker's personal info — name, date of birth, country of birth, passport details"},
            {"name": "Employment Details", "description": "Job title, SOC code, salary, LCA number, worksite address, dates of employment"},
            {"name": "Immigration History", "description": "Current status, prior petitions, any prior violations or out-of-status periods"},
            {"name": "Supporting Documentation", "description": "Upload area for all required and optional documents"},
        ],
    },
    "H-4": {
        "form_number": "I-539",
        "url": "https://www.uscis.gov/i-539",
        "description": "Application to Extend/Change Nonimmigrant Status",
        "human_description": "Dependent visa — for spouses and children (under 21) of H-1B visa holders",
        "who_should_file": "You need this if: you are the spouse or unmarried child (under 21) of an H-1B visa holder and want to live in the U.S. with them.",
        "steps": [
            "Load user profile from memory",
            "Navigate to USCIS I-539 portal",
            "Fill applicant information",
            "Enter principal H-1B holder details",
            "Provide relationship documentation",
            "Upload supporting documents",
            "Review all fields for accuracy",
            "Generate submission summary",
        ],
        "required_docs": [
            "passport",
            "i94",
            "marriage_certificate",
            "h1b_approval_notice",
            "h1b_holder_passport",
            "h1b_holder_pay_stubs",
        ],
        "required_docs_detailed": [
            {"id": "passport", "name": "Valid Passport", "description": "Your unexpired passport with photo page clearly visible", "required": True},
            {"id": "i94", "name": "I-94 Record", "description": "Your most recent arrival/departure record (get it at i94.cbp.dhs.gov)", "required": True},
            {"id": "marriage_certificate", "name": "Marriage Certificate", "description": "Official marriage certificate proving relationship to the H-1B holder (for spouses)", "required": True},
            {"id": "h1b_approval_notice", "name": "H-1B Approval Notice (I-797)", "description": "The principal H-1B holder's most recent I-797 approval notice", "required": True},
            {"id": "h1b_holder_passport", "name": "H-1B Holder's Passport Copy", "description": "Copy of the principal H-1B holder's valid passport", "required": True},
            {"id": "h1b_holder_pay_stubs", "name": "H-1B Holder's Pay Stubs", "description": "Recent pay stubs (last 3 months) from the H-1B holder's employer", "required": True},
            {"id": "birth_certificate", "name": "Birth Certificate", "description": "For children: birth certificate proving relationship to the H-1B holder", "required": False},
        ],
        "estimated_costs": {
            "filing_fee": 470,
            "biometric_fee": 85,
            "total_estimate": "~$555",
        },
        "timeline": {
            "standard_processing": "3-6 months",
            "premium_processing": "Not available for I-539",
            "note": "Processing times vary by USCIS service center. File concurrently with the H-1B petition when possible.",
        },
        "common_mistakes": [
            "Filing before the principal H-1B petition is approved or filed",
            "Using a birth certificate instead of a marriage certificate (or vice versa)",
            "Not including proof that the H-1B holder is maintaining valid status",
            "Missing the H-1B holder's pay stubs to prove employment continuity",
            "Filing with an expired passport",
        ],
        "form_sections": [
            {"name": "Applicant Information", "description": "Your personal details — name, date of birth, address, passport info"},
            {"name": "Current Immigration Status", "description": "Your current visa type, I-94 number, and expiration date"},
            {"name": "Principal H-1B Holder", "description": "Details about the H-1B holder you are dependent on"},
            {"name": "Relationship Evidence", "description": "Marriage certificate or birth certificate proving your relationship"},
            {"name": "Supporting Documentation", "description": "Upload area for all required and optional documents"},
        ],
    },
    "I-130": {
        "form_number": "I-130",
        "url": "https://www.uscis.gov/i-130",
        "description": "Petition for Alien Relative",
        "human_description": "Family green card petition — a U.S. citizen or green card holder sponsors a close family member",
        "who_should_file": "You need this if: you are a U.S. citizen or lawful permanent resident and want to sponsor a qualifying family member (spouse, child, parent, or sibling) for a green card.",
        "steps": [
            "Load user profile from memory",
            "Navigate to USCIS I-130 portal",
            "Fill petitioner information",
            "Fill beneficiary information",
            "Enter relationship details",
            "Upload evidence of relationship",
            "Review all fields for accuracy",
            "Generate submission summary",
        ],
        "required_docs": [
            "passport",
            "proof_of_us_status",
            "marriage_certificate",
            "birth_certificate",
            "evidence_of_relationship",
            "i130a_supplement",
            "divorce_decrees",
        ],
        "required_docs_detailed": [
            {"id": "passport", "name": "Beneficiary's Valid Passport", "description": "The family member's unexpired passport with photo page clearly visible", "required": True},
            {"id": "proof_of_us_status", "name": "Proof of U.S. Citizenship or LPR Status", "description": "U.S. passport, naturalization certificate, or green card of the petitioner", "required": True},
            {"id": "marriage_certificate", "name": "Marriage Certificate", "description": "Official marriage certificate (if petitioning for a spouse)", "required": True},
            {"id": "birth_certificate", "name": "Birth Certificate", "description": "Birth certificate showing the family relationship (for children, parents, or siblings)", "required": True},
            {"id": "evidence_of_relationship", "name": "Evidence of Bona Fide Relationship", "description": "Photos together, joint financial accounts, shared lease or utility bills, affidavits from friends/family", "required": True},
            {"id": "i130a_supplement", "name": "Supplement A (I-130A)", "description": "Required for spouse petitions — contains additional beneficiary information", "required": False},
            {"id": "divorce_decrees", "name": "Divorce Decrees", "description": "Proof that all prior marriages (for both petitioner and beneficiary) were legally terminated", "required": False},
        ],
        "estimated_costs": {
            "filing_fee": 535,
            "biometric_fee": 85,
            "total_estimate": "~$620",
        },
        "timeline": {
            "standard_processing": "12-24 months (immediate relatives) or 2-20+ years (preference categories)",
            "premium_processing": "Not available for I-130",
            "note": "Immediate relatives (spouses, unmarried children under 21, parents of U.S. citizens) have no visa number wait. Other categories are subject to visa bulletin priority dates.",
        },
        "common_mistakes": [
            "Not providing enough evidence of a bona fide relationship (especially for spouse petitions)",
            "Missing divorce decrees for prior marriages of either party",
            "Forgetting to include Supplement A for spouse petitions",
            "Submitting photocopies instead of certified copies of civil documents",
            "Petitioner signing in the wrong section of the form",
        ],
        "form_sections": [
            {"name": "Petitioner Information", "description": "The U.S. citizen or LPR sponsor's personal details and immigration status"},
            {"name": "Beneficiary Information", "description": "The family member's personal details — name, date of birth, address abroad"},
            {"name": "Relationship Details", "description": "How the petitioner and beneficiary are related, with supporting evidence"},
            {"name": "Prior Immigration History", "description": "Any previous petitions, visa applications, or immigration violations"},
            {"name": "Supporting Documentation", "description": "Upload area for civil documents, photos, and relationship evidence"},
        ],
    },
    "I-485": {
        "form_number": "I-485",
        "url": "https://www.uscis.gov/i-485",
        "description": "Application to Register Permanent Residence",
        "human_description": "Green card application — apply for permanent residency while already in the U.S.",
        "who_should_file": "You need this if: you are physically present in the U.S. and eligible to adjust your status to lawful permanent resident (green card holder), based on an approved or concurrently filed immigrant petition.",
        "steps": [
            "Load user profile from memory",
            "Navigate to USCIS I-485 portal",
            "Fill applicant biographical information",
            "Enter immigration history",
            "Provide employment history",
            "Enter address history (last 5 years)",
            "Upload supporting documents",
            "Review all fields for accuracy",
            "Generate submission summary",
        ],
        "required_docs": [
            "passport",
            "i94",
            "birth_certificate",
            "medical_exam_i693",
            "affidavit_of_support_i864",
            "photos",
            "employment_letter",
            "prior_approval_notices",
            "tax_returns",
        ],
        "required_docs_detailed": [
            {"id": "passport", "name": "Valid Passport", "description": "Unexpired passport with photo page clearly visible", "required": True},
            {"id": "i94", "name": "I-94 Record", "description": "Your most recent arrival/departure record (get it at i94.cbp.dhs.gov)", "required": True},
            {"id": "birth_certificate", "name": "Birth Certificate", "description": "Official birth certificate with English translation if not in English", "required": True},
            {"id": "medical_exam_i693", "name": "Medical Examination (I-693)", "description": "Completed by a USCIS-designated civil surgeon. Valid for 2 years from the date of the doctor's signature.", "required": True},
            {"id": "affidavit_of_support_i864", "name": "Affidavit of Support (I-864)", "description": "Financial sponsor's proof they can support you at 125% of the federal poverty guidelines", "required": True},
            {"id": "photos", "name": "Passport-Style Photos", "description": "Two identical 2x2 inch color photos taken within the last 30 days", "required": True},
            {"id": "employment_letter", "name": "Employment Letter", "description": "Current employment verification letter with job title, salary, and start date", "required": True},
            {"id": "prior_approval_notices", "name": "Prior Approval Notices (I-797)", "description": "All prior I-797 approval or receipt notices for any immigration petitions", "required": True},
            {"id": "tax_returns", "name": "Tax Returns", "description": "Federal tax returns (IRS transcripts) for the most recent 3 years", "required": True},
        ],
        "estimated_costs": {
            "filing_fee": 1140,
            "biometric_fee": 85,
            "medical_exam": 200,
            "total_estimate": "~$1,425 (plus ~$200+ for medical exam, varies by doctor)",
        },
        "timeline": {
            "standard_processing": "8-14 months",
            "premium_processing": "Not available for I-485",
            "note": "Must have a current priority date per the Visa Bulletin before filing (unless immediate relative of U.S. citizen). Includes biometrics appointment and interview.",
        },
        "common_mistakes": [
            "Filing before your priority date is current in the Visa Bulletin",
            "Medical exam (I-693) expired — it's only valid for 2 years from the doctor's signature",
            "Incomplete address history (must cover last 5 years with no gaps)",
            "Not disclosing prior immigration violations or out-of-status periods",
            "Missing tax returns or insufficient income on Affidavit of Support",
            "Forgetting to include all prior I-797 approval notices",
        ],
        "form_sections": [
            {"name": "Biographical Information", "description": "Your personal details — name, date of birth, SSN, A-Number if any"},
            {"name": "Immigration History", "description": "All prior entries to the U.S., visa types, and any violations"},
            {"name": "Employment History", "description": "Employers for the last 5 years — company name, address, job title, dates"},
            {"name": "Address History", "description": "All addresses where you lived for the last 5 years"},
            {"name": "Family Information", "description": "Spouse, children, parents — names, dates of birth, immigration status"},
            {"name": "Admissibility Questions", "description": "Yes/no questions about criminal history, health, security, and prior removals"},
            {"name": "Supporting Documentation", "description": "Upload area for all required documents including medical exam and financials"},
        ],
    },
    "I-765": {
        "form_number": "I-765",
        "url": "https://www.uscis.gov/i-765",
        "description": "Application for Employment Authorization",
        "human_description": "Work permit (EAD) — apply for authorization to work in the U.S.",
        "who_should_file": "You need this if: you want to work in the U.S. and don't already have work authorization through your visa. Common filers include pending green card applicants, H-4 spouses (with approved I-140), asylum applicants, and DACA recipients.",
        "steps": [
            "Load user profile from memory",
            "Navigate to USCIS I-765 portal",
            "Fill applicant information",
            "Enter eligibility category",
            "Provide previous EAD details",
            "Upload supporting documents",
            "Review all fields for accuracy",
            "Generate submission summary",
        ],
        "required_docs": [
            "passport",
            "i94",
            "photos",
            "prior_ead",
            "underlying_petition_receipt",
        ],
        "required_docs_detailed": [
            {"id": "passport", "name": "Valid Passport", "description": "Unexpired passport with photo page clearly visible", "required": True},
            {"id": "i94", "name": "I-94 Record", "description": "Your most recent arrival/departure record (get it at i94.cbp.dhs.gov)", "required": True},
            {"id": "photos", "name": "Passport-Style Photos", "description": "Two identical 2x2 inch color photos taken within the last 30 days", "required": True},
            {"id": "prior_ead", "name": "Prior EAD Card", "description": "Copy of your previous Employment Authorization Document (if this is a renewal)", "required": False},
            {"id": "underlying_petition_receipt", "name": "Underlying Petition Receipt", "description": "Receipt notice (I-797) for the petition your EAD eligibility is based on (e.g., I-485, I-589)", "required": True},
        ],
        "estimated_costs": {
            "filing_fee": 410,
            "biometric_fee": 85,
            "total_estimate": "~$495 (fee waiver available for some categories)",
        },
        "timeline": {
            "standard_processing": "3-6 months",
            "premium_processing": "30 business days (available for certain categories)",
            "note": "If filed concurrently with I-485, your EAD and I-485 are processed together. Some categories (e.g., (c)(9) pending AOS) may receive automatic extensions.",
        },
        "common_mistakes": [
            "Selecting the wrong eligibility category code (e.g., (c)(9) vs (c)(10))",
            "Not filing early enough before current EAD expires",
            "Missing the underlying petition receipt notice",
            "Photos not meeting USCIS specifications (wrong size, old photos, glasses)",
            "Not including prior EAD copy for renewal applications",
        ],
        "form_sections": [
            {"name": "Applicant Information", "description": "Your personal details — name, date of birth, SSN, A-Number if any"},
            {"name": "Eligibility Category", "description": "The specific category code that qualifies you for an EAD (e.g., (c)(9) for pending I-485)"},
            {"name": "Previous EAD History", "description": "Details of any prior EADs — card number, expiration date, category"},
            {"name": "Supporting Documentation", "description": "Upload area for photos, petition receipts, and other evidence"},
        ],
    },
    "I-765-OPT": {
        "form_number": "I-765",
        "url": "https://www.uscis.gov/i-765",
        "description": "Application for Employment Authorization — Post-Completion OPT",
        "human_description": "Post-completion OPT work permit — for F-1 students who have completed their degree and want to work in the U.S. for up to 12 months in their field of study",
        "who_should_file": "You need this if: you are an F-1 student who has completed (or will complete within 90 days) your degree program and want temporary work authorization in a job directly related to your major.",
        "steps": [
            "Load user profile from memory",
            "Navigate to USCIS I-765 portal",
            "Fill applicant information",
            "Select eligibility category (c)(3)(B) — Post-Completion OPT",
            "Enter SEVIS ID and DSO information",
            "Enter degree and program details",
            "Upload I-20 with OPT recommendation",
            "Upload supporting documents",
            "Review all fields for accuracy",
            "Generate submission summary",
        ],
        "required_docs": [
            "passport",
            "i94",
            "photos",
            "i20_opt_recommended",
            "transcripts",
            "diploma",
            "prior_ead",
        ],
        "required_docs_detailed": [
            {"id": "passport", "name": "Valid Passport", "description": "Unexpired passport with photo page clearly visible", "required": True},
            {"id": "i94", "name": "I-94 Record", "description": "Your most recent arrival/departure record (get it at i94.cbp.dhs.gov)", "required": True},
            {"id": "photos", "name": "Passport-Style Photos", "description": "Two identical 2x2 inch color photos taken within the last 30 days", "required": True},
            {"id": "i20_opt_recommended", "name": "I-20 with OPT Recommendation", "description": "Form I-20 endorsed by your DSO with the OPT recommendation on page 2. Must show program end date and OPT request dates.", "required": True},
            {"id": "transcripts", "name": "Official Transcripts", "description": "Official transcripts from your U.S. school showing degree completion or expected completion", "required": True},
            {"id": "diploma", "name": "Diploma or Degree Certificate", "description": "Copy of your diploma or degree certificate (if already conferred)", "required": False},
            {"id": "prior_ead", "name": "Prior EAD Card", "description": "Copy of any previous Employment Authorization Document (if you had pre-completion OPT)", "required": False},
        ],
        "estimated_costs": {
            "filing_fee": 410,
            "biometric_fee": 85,
            "total_estimate": "~$495",
        },
        "timeline": {
            "standard_processing": "3-5 months",
            "premium_processing": "30 business days (available for F-1 OPT)",
            "note": "You can file up to 90 days before your program end date and up to 60 days after. You CANNOT work until you receive your EAD card and your OPT start date has passed.",
        },
        "common_mistakes": [
            "Filing outside the allowed window (90 days before to 60 days after program end date)",
            "I-20 missing DSO OPT recommendation endorsement on page 2",
            "Selecting wrong eligibility category — must be (c)(3)(B) for post-completion OPT",
            "SEVIS ID mismatch between I-20 and I-765 form",
            "Working before receiving the EAD card (unauthorized employment)",
            "Not applying for STEM OPT extension (24 months) if eligible — separate filing needed later",
            "Photos not meeting USCIS specifications",
        ],
        "form_sections": [
            {"name": "Applicant Information", "description": "Your personal details — name, date of birth, SSN (if any), A-Number (if any)"},
            {"name": "Eligibility Category", "description": "Select (c)(3)(B) — F-1 student post-completion OPT"},
            {"name": "Academic Program Details", "description": "School name, SEVIS ID, degree level, major/field of study, program start and end dates"},
            {"name": "DSO Information", "description": "Designated School Official name and contact information from your I-20"},
            {"name": "Previous EAD History", "description": "Details of any prior EADs (e.g., pre-completion OPT or CPT)"},
            {"name": "Supporting Documentation", "description": "Upload area for I-20, photos, transcripts, and other evidence"},
        ],
    },
    "I-131": {
        "form_number": "I-131",
        "url": "https://www.uscis.gov/i-131",
        "description": "Application for Travel Document",
        "human_description": "Travel document — get permission to travel abroad while your green card application is pending",
        "who_should_file": "You need this if: you have a pending green card application (I-485) or other pending immigration benefit and want to travel outside the U.S. without abandoning your application.",
        "steps": [
            "Load user profile from memory",
            "Navigate to USCIS I-131 portal",
            "Fill applicant information",
            "Enter travel purpose and dates",
            "Provide current immigration status",
            "Upload supporting documents",
            "Review all fields for accuracy",
            "Generate submission summary",
        ],
        "required_docs": [
            "passport",
            "i94",
            "photos",
            "pending_application_receipt",
            "travel_itinerary",
        ],
        "required_docs_detailed": [
            {"id": "passport", "name": "Valid Passport", "description": "Unexpired passport with photo page clearly visible", "required": True},
            {"id": "i94", "name": "I-94 Record", "description": "Your most recent arrival/departure record (get it at i94.cbp.dhs.gov)", "required": True},
            {"id": "photos", "name": "Passport-Style Photos", "description": "Two identical 2x2 inch color photos taken within the last 30 days", "required": True},
            {"id": "pending_application_receipt", "name": "Pending Application Receipt (I-797)", "description": "Receipt notice for your pending immigration application (e.g., I-485)", "required": True},
            {"id": "travel_itinerary", "name": "Travel Itinerary", "description": "Planned travel dates, destinations, and purpose of travel", "required": False},
        ],
        "estimated_costs": {
            "filing_fee": 630,
            "biometric_fee": 85,
            "total_estimate": "~$715 (no fee if filed concurrently with I-485)",
        },
        "timeline": {
            "standard_processing": "3-6 months",
            "premium_processing": "Not available for I-131",
            "note": "Do NOT travel until you receive the Advance Parole document. Traveling without it while your application is pending may result in abandonment of your pending application.",
        },
        "common_mistakes": [
            "Traveling before receiving the Advance Parole document (abandons pending applications)",
            "Not carrying the physical Advance Parole document when re-entering the U.S.",
            "Filing too late — apply well before your planned travel dates",
            "Not including a clear explanation of why travel is necessary",
            "Forgetting that certain visa holders (e.g., H-1B, L-1) may not need Advance Parole",
        ],
        "form_sections": [
            {"name": "Applicant Information", "description": "Your personal details — name, date of birth, address, passport info"},
            {"name": "Travel Details", "description": "Purpose of travel, planned dates, countries to be visited"},
            {"name": "Current Immigration Status", "description": "Your current status, pending applications, and receipt numbers"},
            {"name": "Supporting Documentation", "description": "Upload area for photos, receipt notices, and travel itinerary"},
        ],
    },
}

# When mock USCIS mode is on, override form URLs to point to local mock server
# and add localhost to PII-allowed domains so Browser Use can inject sensitive data
if USE_MOCK_USCIS:
    _FORM_TO_PAGE = {
        "H-1B": "i-129.html",
        "H-4": "i-539.html",
        "I-130": "i-130.html",
        "I-485": "i-485.html",
        "I-765": "i-765.html",
        "I-765-OPT": "i-765.html",
        "I-131": "i-131.html",
    }
    for _ftype, _page in _FORM_TO_PAGE.items():
        if _ftype in FORM_CONFIGS:
            FORM_CONFIGS[_ftype]["url"] = f"{MOCK_USCIS_BASE_URL}/{_page}"

    if "localhost" not in ALLOWED_DOMAINS:
        ALLOWED_DOMAINS.append("localhost")
    # Add ngrok/tunnel domain to allowed domains for PII injection
    if MOCK_USCIS_TUNNEL_URL:
        from urllib.parse import urlparse
        _tunnel_host = urlparse(MOCK_USCIS_TUNNEL_URL).hostname
        if _tunnel_host and _tunnel_host not in ALLOWED_DOMAINS:
            ALLOWED_DOMAINS.append(_tunnel_host)
