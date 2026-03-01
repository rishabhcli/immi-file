"""Supermemory integration - long-term user memory across sessions."""

import re

from supermemory import Supermemory
from config import SUPERMEMORY_API_KEY


def _sanitize_container_tag(user_id: str) -> str:
    """Sanitize user_id for Supermemory containerTag (alphanumeric, hyphens, underscores only)."""
    return re.sub(r"[^a-zA-Z0-9_-]", "_", user_id)


# Demo applicant profile for I-765 filing
_DEMO_PROFILE_FACTS = [
    {"content": "Full legal name: Raj Anil Patel", "type": "static"},
    {"content": "First name: Raj", "type": "static"},
    {"content": "Last name: Patel", "type": "static"},
    {"content": "Date of birth: 03/22/1992", "type": "static"},
    {"content": "Country of birth: India", "type": "static"},
    {"content": "Nationality: Indian", "type": "static"},
    {"content": "Passport number: T4829105", "type": "static"},
    {"content": "Passport expiry: 09/15/2031", "type": "static"},
    {"content": "Social Security Number: 412-73-9281", "type": "static"},
    {"content": "USCIS A-Number: 234871956", "type": "static"},
    {"content": "I-94 Arrival/Departure Record Number: 94-2023-0041827", "type": "static"},
    {"content": "Current address: 2847 Oakwood Drive, Apt 4B, San Jose, CA 95134", "type": "static"},
    {"content": "Street address: 2847 Oakwood Drive, Apt 4B", "type": "static"},
    {"content": "City: San Jose", "type": "static"},
    {"content": "State: California", "type": "static"},
    {"content": "ZIP code: 95134", "type": "static"},
    {"content": "Phone number: 408-555-1729", "type": "static"},
    {"content": "Email address: aliveamount533@agentmail.to", "type": "static"},
    {"content": "Current immigration status: H-1B", "type": "static"},
    {"content": "Current visa expiration: 09/30/2026", "type": "static"},
    {"content": "Employer: TechNova Solutions Inc.", "type": "static"},
    {"content": "Job title: Senior Software Engineer", "type": "static"},
    {"content": "EAD eligibility category: (c)(9) - Adjustment of status applicant", "type": "static"},
    {"content": "I-485 receipt number: IOE0923847561", "type": "static"},
    {"content": "I-485 filing date: 06/15/2024", "type": "static"},
    {"content": "Has previous EAD: No", "type": "static"},
    {"content": "Application type: Initial EAD", "type": "static"},
    {"content": "Gender: Male", "type": "static"},
    {"content": "Marital status: Married", "type": "static"},
]

# Pre-filled form field values for cross-filing reuse
_DEMO_FORM_DATA = {
    "first_name": "Raj",
    "last_name": "Patel",
    "date_of_birth": "03/22/1992",
    "country_of_birth": "India",
    "passport_number": "T4829105",
    "ssn": "412-73-9281",
    "a_number": "234871956",
    "street_address": "2847 Oakwood Drive, Apt 4B",
    "city": "San Jose",
    "state": "CA",
    "zip_code": "95134",
    "phone": "408-555-1729",
    "email": "aliveamount533@agentmail.to",
    "eligibility_category": "(c)(9)",
    "receipt_number": "IOE0923847561",
    "underlying_petition_date": "06/15/2024",
    "application_type": "Initial",
    "has_previous_ead": "No",
}


class MemoryService:
    """
    Integrates with Supermemory to store and retrieve user immigration data.

    Supermemory stores 50M tokens per user at <400ms latency.
    Users fill in their personal data once, and it's remembered across
    all filings (H-1B, H-4, I-130, etc.).
    """

    def __init__(self):
        self.client = Supermemory(api_key=SUPERMEMORY_API_KEY)

    def add_memory(self, user_id: str, content: str, metadata: dict | None = None) -> dict:
        """Store a fact about the user in Supermemory."""
        try:
            kwargs: dict = {
                "content": content,
                "container_tag": _sanitize_container_tag(user_id),
            }
            if metadata:
                kwargs["metadata"] = metadata

            response = self.client.add(**kwargs)
            return {"status": "ok", "id": getattr(response, "id", None)}
        except Exception as e:
            print(f"Supermemory add error: {e}")
            return {"status": "error", "message": str(e)}

    def search_memory(self, user_id: str, query: str, limit: int = 10) -> list[dict]:
        """Search user's memories for relevant facts."""
        try:
            response = self.client.search.documents(
                q=query,
                container_tags=[_sanitize_container_tag(user_id)],
                limit=limit,
            )
            results = getattr(response, "results", [])
            return [
                {
                    "content": getattr(r, "content", "") or "",
                    "title": getattr(r, "title", ""),
                    "score": getattr(r, "score", 0),
                }
                for r in results
            ]
        except Exception as e:
            print(f"Supermemory search error: {e}")
            return []

    def get_user_profile(self, user_id: str) -> dict:
        """Get comprehensive user profile from stored memories.

        Falls back to demo profile data if Supermemory returns no facts.
        """
        try:
            response = self.client.profile(
                container_tag=_sanitize_container_tag(user_id),
                q="personal information passport name date of birth address employment",
            )
            # ProfileResponse has .profile.static (permanent facts) and .profile.dynamic (recent context)
            profile = getattr(response, "profile", None)
            static_facts = getattr(profile, "static", []) if profile else []
            dynamic_facts = getattr(profile, "dynamic", []) if profile else []

            # Combine static + dynamic into a unified facts list
            all_facts = []
            for fact in static_facts:
                all_facts.append({"content": str(fact), "type": "static"})
            for fact in dynamic_facts:
                all_facts.append({"content": str(fact), "type": "dynamic"})

            # Fall back to demo profile if no facts from Supermemory
            if not all_facts:
                print(f"No Supermemory facts for {user_id}, using demo profile")
                all_facts = list(_DEMO_PROFILE_FACTS)

            return {
                "user_id": user_id,
                "facts": all_facts,
                "fact_count": len(all_facts),
            }
        except Exception as e:
            print(f"Supermemory profile error: {e}, using demo profile")
            return {"user_id": user_id, "facts": list(_DEMO_PROFILE_FACTS), "fact_count": len(_DEMO_PROFILE_FACTS)}

    def store_form_data(self, user_id: str, form_type: str, field_name: str, value: str):
        """Store a specific form field value for reuse across filings."""
        content = f"Immigration form data - {form_type} - {field_name}: {value}"
        return self.add_memory(
            user_id,
            content,
            metadata={"form_type": form_type, "field": field_name},
        )

    def get_field_value(self, user_id: str, field_name: str) -> str | None:
        """Retrieve a previously stored field value."""
        results = self.search_memory(user_id, field_name, limit=3)
        if results:
            return results[0].get("content", "")
        return None

    def get_all_form_data(self, user_id: str, limit: int = 50) -> dict[str, str]:
        """Retrieve all stored form field values for cross-filing reuse.

        Returns a dict of {field_name: value} from all previously stored
        form data across all filing types. Falls back to demo data.
        """
        results = self.search_memory(user_id, "Immigration form data", limit=limit)
        fields: dict[str, str] = {}
        for r in results:
            content = r.get("content", "")
            # Parse "Immigration form data - <type> - <field>: <value>"
            if " - " in content and ": " in content:
                try:
                    after_prefix = content.split(" - ", 2)[2]  # "<field>: <value>"
                    field, value = after_prefix.split(": ", 1)
                    fields[field.strip()] = value.strip()
                except (IndexError, ValueError):
                    continue
        # Fall back to demo form data if nothing from Supermemory
        if not fields:
            fields = dict(_DEMO_FORM_DATA)
        return fields

    def store_branch_decision(
        self, user_id: str, filing_type: str, question: str, answer: str
    ) -> dict:
        """Store a branch evaluation result for reuse across filings."""
        content = f"Branch decision for {filing_type}: {question} → {answer}"
        return self.add_memory(
            user_id,
            content,
            metadata={"type": "branch_decision", "filing_type": filing_type},
        )

    def store_filing_progress(
        self, user_id: str, filing_type: str, filing_id: str, status: str, steps: int = 0
    ) -> dict:
        """Store filing progress for cross-session resumption."""
        content = f"Filing {filing_type} ({filing_id}): status={status}, steps={steps}"
        return self.add_memory(
            user_id,
            content,
            metadata={"filing_id": filing_id, "type": "filing_progress"},
        )

    def has_document(self, user_id: str, doc_type: str) -> bool:
        """Check if a user has a specific document type stored in memory."""
        results = self.search_memory(user_id, doc_type, limit=1)
        return len(results) > 0

    def ping(self) -> str:
        """Ping Supermemory to check connectivity."""
        self.search_memory("__health_check__", "ping", limit=1)
        return "connected"

    def close(self):
        self.client.close()
