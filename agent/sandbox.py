"""Daytona integration - sandboxed execution for safe browser automation."""

import httpx
from config import DAYTONA_API_KEY, USE_SANDBOX


class SandboxService:
    """
    Daytona integration for running Browser Use in a sandboxed environment.

    During development/demo, the browser agent runs inside a Daytona sandbox
    to prevent accidental real form submissions on government portals.
    """

    def __init__(self):
        self.api_key = DAYTONA_API_KEY
        self.base_url = "https://api.daytona.io/v1"
        self.enabled = USE_SANDBOX and bool(self.api_key)
        self._sandbox_id: str | None = None

    def is_enabled(self) -> bool:
        return self.enabled

    def create_sandbox(self, name: str = "immifile-agent") -> dict:
        """Create a Daytona sandbox for the browser agent session."""
        if not self.enabled:
            return {"status": "disabled", "message": "Sandbox mode not enabled"}

        try:
            with httpx.Client(timeout=30) as client:
                response = client.post(
                    f"{self.base_url}/sandboxes",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "name": name,
                        "image": "python:3.13-slim",
                        "resources": {
                            "cpu": 2,
                            "memory": "4Gi",
                        },
                        "env": {
                            "BROWSER_HEADLESS": "true",
                        },
                    },
                )
                if response.status_code in (200, 201):
                    data = response.json()
                    self._sandbox_id = data.get("id", data.get("sandbox_id"))
                    return {
                        "status": "created",
                        "sandbox_id": self._sandbox_id,
                    }
                return {
                    "status": "error",
                    "message": f"Daytona API returned {response.status_code}",
                }
        except Exception as e:
            print(f"Daytona sandbox creation error: {e}")
            return {"status": "error", "message": str(e)}

    def get_sandbox_url(self) -> str | None:
        """Get the sandbox URL for Browser Use to connect to."""
        if not self._sandbox_id:
            return None
        return f"{self.base_url}/sandboxes/{self._sandbox_id}"

    def destroy_sandbox(self) -> dict:
        """Destroy the sandbox after the filing session completes."""
        if not self.enabled or not self._sandbox_id:
            return {"status": "no_sandbox"}

        try:
            with httpx.Client(timeout=10) as client:
                client.delete(
                    f"{self.base_url}/sandboxes/{self._sandbox_id}",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                )
            sandbox_id = self._sandbox_id
            self._sandbox_id = None
            return {"status": "destroyed", "sandbox_id": sandbox_id}
        except Exception as e:
            print(f"Daytona sandbox cleanup error: {e}")
            return {"status": "error", "message": str(e)}
