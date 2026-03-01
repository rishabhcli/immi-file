"""AgentMail integration - email communication for filing notifications."""

import re
import time
import uuid
from datetime import datetime, timedelta

from agentmail import AgentMail
from config import AGENTMAIL_API_KEY


class EmailService:
    """
    AgentMail integration for:
    - Filing confirmation receipts
    - Status update emails
    - Deadline reminders
    - Document intake via email
    - Multi-language notifications
    """

    def __init__(self):
        self.client = AgentMail(api_key=AGENTMAIL_API_KEY)
        self.inbox_id: str | None = None
        self.inbox_address: str | None = None

    def create_inbox(self, username: str | None = None) -> str:
        """Create an agent inbox for sending/receiving immigration emails."""
        try:
            from agentmail.inboxes.types import CreateInboxRequest
            request = CreateInboxRequest(username=username) if username else None
            inbox = self.client.inboxes.create(request=request)
            # Inbox fields: inbox_id (the email address), display_name, client_id
            self.inbox_id = inbox.inbox_id
            self.inbox_address = inbox.inbox_id  # inbox_id IS the email address
            return self.inbox_address or ""
        except Exception as e:
            print(f"AgentMail create inbox error: {e}")
            return ""

    def send_filing_confirmation(self, to_email: str, filing_type: str, filing_id: str) -> dict:
        """Send a filing confirmation email with .ics calendar milestones."""
        subject = f"ImmiFile: Your {filing_type} Filing Has Been Started"
        body = f"""Hello,

Your {filing_type} immigration filing (ID: {filing_id}) has been initiated by the ImmiFile Agent.

What happens next:
1. Our AI agent will navigate the USCIS portal and fill in your information
2. You'll receive real-time updates as each section is completed
3. Before final submission, you'll get a review summary for approval

You can track your filing progress at any time in the ImmiFile dashboard.

If you need to provide additional documents, simply reply to this email with attachments.

A calendar event has been attached with estimated processing milestones.

Best regards,
ImmiFile Agent

---
Powered by AgentMail, Browser Use, and OpenAI GPT-4o
"""
        # Attach a .ics with an estimated processing milestone (90 days out)
        milestone_date = datetime.utcnow() + timedelta(days=90)
        ics = self._generate_ics(
            summary=f"ImmiFile: {filing_type} Processing Milestone",
            description=f"Estimated processing checkpoint for your {filing_type} filing (ID: {filing_id}). "
                        f"Check your ImmiFile dashboard for the latest status.",
            dt_start=milestone_date,
            reminder_minutes=1440,  # 1 day before
        )
        return self._send_email_with_ics(to_email, subject, body, ics, f"immifile-{filing_type}-milestone.ics")

    def send_status_update(
        self, to_email: str, filing_type: str, progress: int, current_step: str
    ) -> dict:
        """Send a filing status update email."""
        subject = f"ImmiFile: {filing_type} Filing Progress - {progress}% Complete"
        body = f"""Hello,

Here's an update on your {filing_type} filing:

Progress: {progress}% complete
Current Step: {current_step}

The agent is actively working on your filing. You'll receive another update when the next milestone is reached.

Best regards,
ImmiFile Agent
"""
        return self._send_email(to_email, subject, body)

    def send_deadline_reminder(
        self, to_email: str, filing_type: str, deadline: str, details: str
    ) -> dict:
        """Send a deadline reminder email with .ics calendar event."""
        subject = f"ImmiFile Reminder: {filing_type} Deadline Approaching - {deadline}"
        body = f"""Hello,

Important deadline reminder for your {filing_type} filing:

Deadline: {deadline}
Details: {details}

Please ensure all required documents are uploaded and your information is up to date.

A calendar event is attached so you can add this deadline to your calendar.

Best regards,
ImmiFile Agent
"""
        # Parse deadline string into a datetime for the .ics
        try:
            dt = datetime.strptime(deadline, "%Y-%m-%d")
        except ValueError:
            try:
                dt = datetime.strptime(deadline, "%m/%d/%Y")
            except ValueError:
                dt = datetime.utcnow() + timedelta(days=7)  # fallback

        ics = self._generate_ics(
            summary=f"ImmiFile: {filing_type} Filing Deadline",
            description=f"Deadline: {deadline}\n{details}",
            dt_start=dt,
            reminder_minutes=1440,  # 1 day before
        )
        return self._send_email_with_ics(to_email, subject, body, ics, f"immifile-{filing_type}-deadline.ics")

    def send_review_request(
        self, to_email: str, filing_type: str, summary: str
    ) -> dict:
        """Send a review request before final submission."""
        subject = f"ImmiFile: Your {filing_type} Filing is Ready for Review"
        body = f"""Hello,

Your {filing_type} filing is complete and ready for your review before submission.

Filing Summary:
{summary}

IMPORTANT: Please review all information carefully before approving submission.
Reply to this email with "APPROVE" to proceed or "REVISE" with corrections needed.

Best regards,
ImmiFile Agent
"""
        return self._send_email(to_email, subject, body)

    _LEGAL_FOOTER = """
---
DISCLAIMER: ImmiFile is a clerical filing assistant tool, not a law firm or
licensed immigration practitioner. This communication is not legal advice.
ImmiFile does not recommend visa types, interpret immigration law, or advise
on legal strategy. Consult a qualified immigration attorney for legal guidance.
Powered by AgentMail, Browser Use, and OpenAI GPT-4o"""

    def _send_email(self, to_email: str, subject: str, body: str) -> dict:
        """Send an email via AgentMail."""
        try:
            if not self.inbox_id:
                self.create_inbox("immifile-agent")

            if not self.inbox_id:
                return {"status": "error", "message": "No inbox available"}

            body_with_disclaimer = body.rstrip() + self._LEGAL_FOOTER

            response = self.client.inboxes.messages.send(
                inbox_id=self.inbox_id,
                to=to_email,
                subject=subject,
                text=body_with_disclaimer,
            )
            # SendMessageResponse has message_id and thread_id
            return {"status": "sent", "message_id": response.message_id}
        except Exception as e:
            print(f"AgentMail send error: {e}")
            return {"status": "error", "message": str(e)}

    def send_signature_request(
        self, to_email: str, filing_type: str, form_summary: str
    ) -> dict:
        """Send wet-ink signature instructions via email.

        Per 8 C.F.R. § 103.2(a)(2), immigration forms require handwritten
        signatures. This email instructs the user to print, sign, scan,
        and reply with the signed document.
        """
        subject = f"ImmiFile: Signature Required for Your {filing_type} Filing"
        body = f"""Hello,

Your {filing_type} filing has been reviewed and approved. Before submission,
federal regulations (8 C.F.R. § 103.2(a)(2)) require a wet-ink signature.

WHAT TO DO:
1. Print the completed form (attached or available in your ImmiFile dashboard)
2. Sign with a pen (wet ink) on every signature line
3. Scan or photograph the signed pages
4. Reply to this email with the signed pages attached

Filing Summary:
{form_summary}

IMPORTANT: Do not use digital signatures — USCIS requires physical ink signatures
on paper forms. The agent will hold your filing until we receive your signed pages.

Best regards,
ImmiFile Agent
"""
        return self._send_email(to_email, subject, body)

    def check_for_signature_reply(self, filing_id: str) -> dict | None:
        """Check inbox for a reply with signature attachments for a filing."""
        try:
            if not self.inbox_id:
                return None

            response = self.client.inboxes.messages.list(inbox_id=self.inbox_id)
            for m in response.messages:
                subject = (m.subject or "").lower()
                if "signature" in subject and "required" in subject:
                    # Check if this is a reply (has attachments)
                    preview = (m.preview or "").lower()
                    if any(kw in preview for kw in ["attached", "signed", "scan"]):
                        return {
                            "message_id": m.message_id,
                            "from": m.from_,
                            "subject": m.subject,
                            "has_signature": True,
                        }
            return None
        except Exception as e:
            print(f"AgentMail signature check error: {e}")
            return None

    def get_otp_code(self, inbox_address: str, timeout: int = 60) -> str | None:
        """Poll an AgentMail inbox for the most recent 2FA/OTP code.

        Looks for emails from USCIS/login.gov containing a verification code.
        The code is embedded in the HTML body in a styled <span>.
        Returns the most recent code found, or None on timeout.
        """
        deadline = time.time() + timeout

        while time.time() < deadline:
            try:
                response = self.client.inboxes.messages.list(inbox_id=inbox_address)
                # Check most recent messages first
                for m in (response.messages or [])[:5]:
                    subject = (m.subject or "").lower()

                    if "verification" not in subject and "code" not in subject:
                        continue

                    # Fetch full message to get HTML body
                    try:
                        full = self.client.inboxes.messages.get(
                            inbox_id=inbox_address,
                            message_id=m.message_id,
                        )
                        html = getattr(full, "html", "") or ""
                        text = getattr(full, "text", "") or ""
                    except Exception:
                        continue

                    # Look for the USCIS verification code pattern in HTML:
                    # "secure verification code: <span ...>XXXXXX</span>"
                    code_match = re.search(
                        r'verification\s+code[:\s]*<[^>]*>(\d{6,8})</[^>]*>',
                        html, re.IGNORECASE,
                    )
                    if code_match:
                        print(f"AgentMail OTP found: {code_match.group(1)} (from HTML)")
                        return code_match.group(1)

                    # Fallback: look for standalone 6-digit code in text body
                    # (not preceded by # which indicates a CSS color)
                    if text:
                        text_match = re.search(r'(?<!#)\b(\d{6})\b', text)
                        if text_match:
                            print(f"AgentMail OTP found: {text_match.group(1)} (from text)")
                            return text_match.group(1)

            except Exception as e:
                print(f"AgentMail OTP poll error: {e}")

            time.sleep(3)

        return None

    # --- Inbound email monitoring ---

    def wait_for_confirmation(self, filing_id: str, timeout: int = 120) -> dict | None:
        """Poll inbox for a confirmation email matching this filing.

        Returns parsed confirmation data or None on timeout.
        """
        deadline = time.time() + timeout
        while time.time() < deadline:
            messages = self.get_latest_messages(count=20)
            for msg in messages:
                subject = (msg.get("subject") or "").lower()
                body = (msg.get("body") or msg.get("preview") or "").lower()
                if filing_id.lower() in body or "receipt" in subject or "received" in subject or "confirmation" in subject:
                    return self.parse_confirmation_email(msg)
            time.sleep(5)
        return None

    def get_latest_messages(self, count: int = 10) -> list[dict]:
        """Fetch recent messages with full body text."""
        try:
            if not self.inbox_id:
                return []
            response = self.client.inboxes.messages.list(inbox_id=self.inbox_id)
            results = []
            for m in (response.messages or [])[:count]:
                msg_data = {
                    "message_id": m.message_id,
                    "subject": m.subject or "",
                    "from": m.from_,
                    "preview": m.preview or "",
                    "body": "",
                }
                # Try to fetch full message body
                try:
                    full = self.client.inboxes.messages.get(
                        inbox_id=self.inbox_id,
                        message_id=m.message_id,
                    )
                    msg_data["body"] = getattr(full, "text", "") or getattr(full, "html", "") or ""
                except Exception:
                    msg_data["body"] = m.preview or ""
                results.append(msg_data)
            return results
        except Exception as e:
            print(f"AgentMail get messages error: {e}")
            return []

    def parse_confirmation_email(self, message: dict) -> dict:
        """Extract receipt number, dates, and next steps from a confirmation email."""
        body = message.get("body") or message.get("preview") or ""

        # Extract receipt number patterns like IOE-XXXXXXXXXX or IOE0912345678
        receipt_match = re.search(r'(IOE[-\s]?\d{10,13})', body, re.IGNORECASE)
        receipt_number = receipt_match.group(1) if receipt_match else None

        # Extract dates (MM/DD/YYYY or YYYY-MM-DD patterns)
        date_matches = re.findall(r'\d{1,2}/\d{1,2}/\d{4}|\d{4}-\d{2}-\d{2}', body)

        return {
            "message_id": message.get("message_id"),
            "subject": message.get("subject"),
            "receipt_number": receipt_number,
            "dates_found": date_matches,
            "body": body[:2000],
            "received": True,
        }

    # --- Calendar .ics generation ---

    @staticmethod
    def _generate_ics(
        summary: str,
        description: str,
        dt_start: datetime,
        dt_end: datetime | None = None,
        reminder_minutes: int = 60,
    ) -> str:
        """Generate an RFC 5545 .ics calendar event string."""
        uid = f"{uuid.uuid4()}@immifile.agent"
        dt_end = dt_end or (dt_start + timedelta(hours=1))
        now = datetime.utcnow()

        def _fmt(dt: datetime) -> str:
            return dt.strftime("%Y%m%dT%H%M%SZ")

        # Escape special chars per RFC 5545
        def _esc(text: str) -> str:
            return text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")

        lines = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//ImmiFile Agent//EN",
            "CALSCALE:GREGORIAN",
            "METHOD:PUBLISH",
            "BEGIN:VEVENT",
            f"UID:{uid}",
            f"DTSTAMP:{_fmt(now)}",
            f"DTSTART:{_fmt(dt_start)}",
            f"DTEND:{_fmt(dt_end)}",
            f"SUMMARY:{_esc(summary)}",
            f"DESCRIPTION:{_esc(description)}",
            "BEGIN:VALARM",
            "TRIGGER:-PT{}M".format(reminder_minutes),
            "ACTION:DISPLAY",
            f"DESCRIPTION:Reminder: {_esc(summary)}",
            "END:VALARM",
            "END:VEVENT",
            "END:VCALENDAR",
        ]
        return "\r\n".join(lines)

    def _send_email_with_ics(
        self, to_email: str, subject: str, body: str, ics_content: str, ics_filename: str
    ) -> dict:
        """Send an email with an .ics calendar attachment via AgentMail."""
        try:
            if not self.inbox_id:
                self.create_inbox("immifile-agent")
            if not self.inbox_id:
                return {"status": "error", "message": "No inbox available"}

            body_with_disclaimer = body.rstrip() + self._LEGAL_FOOTER

            import base64
            ics_b64 = base64.b64encode(ics_content.encode("utf-8")).decode("ascii")

            # AgentMail supports attachments parameter
            response = self.client.inboxes.messages.send(
                inbox_id=self.inbox_id,
                to=to_email,
                subject=subject,
                text=body_with_disclaimer,
                attachments=[{
                    "filename": ics_filename,
                    "content": ics_b64,
                    "content_type": "text/calendar",
                }],
            )
            return {"status": "sent", "message_id": response.message_id}
        except Exception as e:
            print(f"AgentMail send (with .ics) error: {e}")
            # Fall back to sending without attachment
            return self._send_email(to_email, subject, body)

    def check_inbox(self) -> list[dict]:
        """Check inbox for replies (document submissions, approvals)."""
        try:
            if not self.inbox_id:
                return []
            response = self.client.inboxes.messages.list(inbox_id=self.inbox_id)
            # ListMessagesResponse has .messages (list of MessageItem)
            messages = response.messages
            return [
                {
                    "message_id": m.message_id,
                    "subject": m.subject or "",
                    "from": m.from_,
                    "preview": m.preview or "",
                }
                for m in messages
            ]
        except Exception as e:
            print(f"AgentMail check inbox error: {e}")
            return []
