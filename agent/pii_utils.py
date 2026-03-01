"""PII protection utilities using Browser Use sensitive_data and redaction."""

import re

# Government portal domains where real values should be injected
USCIS_DOMAINS = ["uscis.gov", "my.uscis.gov", "login.gov", "myaccount.uscis.gov", "egov.uscis.gov"]

# Field patterns for identifying PII in profile facts
_PII_PATTERNS: list[tuple[str, str, re.Pattern]] = [
    ("ssn", "SSN", re.compile(r"\b\d{3}-\d{2}-\d{4}\b")),
    ("passport_number", "PASSPORT", re.compile(r"\b[A-Z]\d{7,8}\b")),
    ("a_number", "A_NUMBER", re.compile(r"\b\d{9}\b")),
    ("ein", "EIN", re.compile(r"\b\d{2}-\d{7}\b")),
    ("date_of_birth", "DOB", re.compile(r"\b\d{2}/\d{2}/\d{4}\b")),
]

# Text-match patterns for extracting non-PII fields from profile facts
_TEXT_FIELD_PATTERNS: list[tuple[str, re.Pattern]] = [
    ("first_name", re.compile(r"First name:\s*(.+)", re.IGNORECASE)),
    ("last_name", re.compile(r"Last name:\s*(.+)", re.IGNORECASE)),
    ("country_of_birth", re.compile(r"Country of birth:\s*(.+)", re.IGNORECASE)),
    ("street_address", re.compile(r"Street address:\s*(.+)", re.IGNORECASE)),
    ("city", re.compile(r"(?:^|\n)City:\s*(.+)", re.IGNORECASE)),
    ("state", re.compile(r"(?:^|\n)State:\s*(.+)", re.IGNORECASE)),
    ("zip_code", re.compile(r"ZIP code:\s*(.+)", re.IGNORECASE)),
    ("phone", re.compile(r"Phone number:\s*(.+)", re.IGNORECASE)),
    ("email", re.compile(r"Email address:\s*(.+)", re.IGNORECASE)),
    ("eligibility_category", re.compile(r"EAD eligibility category:\s*(.+)", re.IGNORECASE)),
    ("receipt_number", re.compile(r"I-485 receipt number:\s*(.+)", re.IGNORECASE)),
    ("application_type", re.compile(r"Application type:\s*(.+)", re.IGNORECASE)),
]


_LOGIN_CREDENTIALS = {
    "login_email": "aliveamount533@agentmail.to",
    "login_password": "Testpassword1234!!",
}


def build_sensitive_data(profile_facts: list[dict]) -> dict:
    """Build Browser Use `sensitive_data` dict from Supermemory profile facts.

    Returns domain-scoped format required by Browser Use v0.12.0:
        {"uscis.gov": {"ssn": "123-45-6789", "passport_number": "A12345678"}, ...}

    Browser Use replaces <secret>ssn</secret> tokens with real values ONLY when
    the current page URL matches a domain key. The LLM never sees the real values.
    """
    fields: dict[str, str] = {}

    for fact in profile_facts:
        content = fact.get("content", "")
        if not content:
            continue

        # Extract PII via regex
        for field_key, _label, pattern in _PII_PATTERNS:
            match = pattern.search(content)
            if match and field_key not in fields:
                fields[field_key] = match.group()

        # Extract non-PII text fields
        for field_key, pattern in _TEXT_FIELD_PATTERNS:
            match = pattern.search(content)
            if match and field_key not in fields:
                fields[field_key] = match.group(1).strip()

    # Domain-scoped: same fields available on all USCIS domains
    result = {domain: dict(fields) for domain in USCIS_DOMAINS}

    # Add login credentials
    for domain in USCIS_DOMAINS:
        result.setdefault(domain, {}).update(_LOGIN_CREDENTIALS)

    return result


def redact_pii_from_context(text: str, profile_facts: list[dict]) -> str:
    """Replace real PII values with placeholder tokens in text.

    Used to sanitize profile context before embedding in LLM prompts,
    so the model sees <SSN> instead of the actual number.
    """
    redacted = text

    for fact in profile_facts:
        content = fact.get("content", "")
        if not content:
            continue

        for _field_key, label, pattern in _PII_PATTERNS:
            match = pattern.search(content)
            if match:
                real_value = match.group()
                redacted = redacted.replace(real_value, f"<{label}>")

    return redacted
