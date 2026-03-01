"""HUD integration - agent evaluation and form-filling accuracy benchmarks."""

import json
import httpx
from config import HUD_API_KEY


class EvaluationService:
    """
    HUD integration for evaluating agent form-filling accuracy.

    After each filing attempt, compares filled values against expected
    values from the user's Supermemory profile and reports metrics.
    """

    def __init__(self):
        self.api_key = HUD_API_KEY
        self.base_url = "https://api.hud.so/v1"
        self.enabled = bool(self.api_key)

    def evaluate_filing(
        self,
        filing_id: str,
        filing_type: str,
        expected_fields: dict[str, str],
        result: dict,
    ) -> dict:
        """Evaluate a filing result against expected field values.

        Args:
            filing_id: Unique filing identifier.
            filing_type: Form type (H-1B, H-4, etc.).
            expected_fields: Dict of field_name -> expected_value from Supermemory.
            result: The filing result from Browser Use execution.

        Returns:
            Evaluation metrics dict.
        """
        # Compute local accuracy metrics
        filled_result = result.get("result", "")
        steps_taken = result.get("steps_taken", 0)
        success = result.get("success", False)
        errors = result.get("errors", [])

        # Count fields that appear in the result output
        fields_found = 0
        fields_missing = 0
        needs_input = 0

        for field_name, expected_value in expected_fields.items():
            if expected_value and expected_value in filled_result:
                fields_found += 1
            elif "[NEEDS USER INPUT]" in filled_result and field_name in filled_result:
                needs_input += 1
            else:
                fields_missing += 1

        total_fields = len(expected_fields) or 1
        accuracy = fields_found / total_fields

        metrics = {
            "filing_id": filing_id,
            "filing_type": filing_type,
            "success": success,
            "accuracy": round(accuracy, 3),
            "fields_total": len(expected_fields),
            "fields_filled": fields_found,
            "fields_missing": fields_missing,
            "fields_needs_input": needs_input,
            "steps_taken": steps_taken,
            "error_count": len(errors),
        }

        # Report to HUD if API key is configured
        if self.enabled:
            self._report_to_hud(metrics)

        return metrics

    def _report_to_hud(self, metrics: dict) -> None:
        """Report evaluation metrics to HUD API."""
        try:
            with httpx.Client(timeout=10) as client:
                client.post(
                    f"{self.base_url}/evaluations",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "task_id": metrics["filing_id"],
                        "task_type": f"immigration_filing_{metrics['filing_type']}",
                        "metrics": metrics,
                        "success": metrics["success"],
                    },
                )
        except Exception as e:
            print(f"HUD evaluation report error: {e}")
