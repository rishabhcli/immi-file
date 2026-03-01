"""Dedalus Labs integration - agent orchestration with non-linear workflows.

Uses the Dedalus SDK for:
- DedalusRunner: Multi-turn agentic workflows with automatic tool calling
- Policy-based multi-model routing: cheap models for lookups, frontier for reasoning
- Custom tools: Define Python functions as tools for the agent
- Chat completions: Direct LLM calls for simple branch evaluation
"""

import json
from dedalus_labs import Dedalus, DedalusRunner
from config import DEDALUS_API_KEY, FORM_CONFIGS


def _filing_model_policy(context: dict) -> dict:
    """Policy-based multi-model routing for filing orchestration.

    Routes to different models based on conversation step and content:
    - Early steps (data gathering): use gpt-4o-mini for speed/cost
    - Later steps (complex reasoning, branch evaluation): use gpt-4o
    - Error recovery: escalate to gpt-4o
    """
    step = context.get("step", 0)
    messages = context.get("messages", [])

    # Early steps: cheaper model for data lookup and simple tool calls
    if step <= 3:
        return {"model": "openai/gpt-4o-mini", "temperature": 0}

    # Check if recent messages contain errors or complex reasoning needs
    recent_content = " ".join(
        str(msg.get("content", "")) for msg in messages[-3:]
    ).lower()

    if any(kw in recent_content for kw in ["error", "failed", "unclear", "conflict"]):
        return {"model": "openai/gpt-4o", "temperature": 0}

    # Default: frontier model for field value determination and branch decisions
    return {"model": "openai/gpt-4o", "temperature": 0}


class FilingOrchestrator:
    """
    Dedalus Labs integration for orchestrating immigration filing workflows.

    Uses DedalusRunner for agentic, multi-step workflows with:
    - Custom tools for memory lookup, document retrieval, branch evaluation
    - Policy-based multi-model routing (cheap models for simple fields, frontier for complex)
    - Non-linear execution with conditional branching
    """

    def __init__(self):
        self.client = Dedalus(api_key=DEDALUS_API_KEY)
        self.runner = DedalusRunner(self.client, verbose=True)

    def get_workflow_for_filing(self, filing_type: str) -> dict:
        """
        Generate a workflow definition for a filing type.
        Used for UI display and local step tracking.
        """
        config = FORM_CONFIGS.get(filing_type, {})
        steps = config.get("steps", [])

        workflow = {
            "id": f"filing_{filing_type.lower().replace('-', '_')}",
            "name": f"{filing_type} Filing Workflow",
            "steps": [],
            "branches": [],
        }

        for i, step_name in enumerate(steps):
            step = {
                "id": f"step_{i}",
                "name": step_name,
                "type": self._classify_step(step_name),
                "model": self._get_model_for_step(step_name),
            }
            workflow["steps"].append(step)

        workflow["branches"] = self._get_conditional_branches(filing_type)
        return workflow

    def run_filing_orchestration(
        self,
        filing_type: str,
        user_context: str,
        knowledge_context: str,
        memory_tools: list | None = None,
    ) -> dict:
        """
        Execute the filing workflow through Dedalus Labs DedalusRunner.

        This is the core integration: Dedalus orchestrates the multi-step
        filing process with:
        - Policy-based model routing (cheap for lookups, frontier for reasoning)
        - Automatic tool calling (field lookup, doc requirements, branch eval)
        - Multi-turn conversation with full context preservation
        """
        config = FORM_CONFIGS.get(filing_type, {})
        branches = self._get_conditional_branches(filing_type)
        branches_text = "\n".join(
            [f"- If '{b['question']}' → take path: {b['true_path']}" for b in branches]
        )

        task_prompt = f"""You are an immigration filing orchestrator for a {filing_type} application.

LEGAL CONSTRAINT: You are a clerical orchestrator only. You MUST NOT recommend visa types, interpret immigration law, or advise on legal strategy. Only determine field values from user-provided data and flag fields that need user input.

FORM: {config.get('form_number', '')} - {config.get('description', '')}

USER DATA:
{user_context}

IMMIGRATION KNOWLEDGE:
{knowledge_context}

REQUIRED STEPS:
{chr(10).join(f'{i+1}. {s}' for i, s in enumerate(config.get('steps', [])))}

CONDITIONAL BRANCHES TO HANDLE:
{branches_text}

INSTRUCTIONS:
- Execute each step in order
- Use the provided tools to look up user data and form knowledge
- Handle conditional branches by evaluating user data
- For each field, determine the correct value from user data or mark as "[NEEDS USER INPUT]"
- Return a structured summary of all fields and their values
- Flag any fields that require user decision or additional documents
"""

        # Define custom tools for the orchestrator
        tools = self._build_tools(memory_tools)

        try:
            result = self.runner.run(
                input=task_prompt,
                tools=tools,
                model=["openai/gpt-4o", "openai/gpt-4o-mini"],
                policy=_filing_model_policy,
                max_steps=20,
                temperature=0,
            )

            return {
                "status": "completed",
                "output": result.final_output,
                "steps_used": result.steps_used,
                "tools_called": result.tools_called,
                "messages": result.messages,
            }
        except Exception as e:
            print(f"Dedalus orchestration error: {e}")
            return {
                "status": "error",
                "message": str(e),
                "output": "",
            }

    def evaluate_branch(self, question: str, user_context: str) -> str:
        """
        Use Dedalus chat completions to evaluate a conditional branch.
        Uses gpt-4o-mini for simple yes/no decisions (cost-efficient).
        """
        try:
            completion = self.client.chat.completions.create(
                messages=[
                    {
                        "role": "system",
                        "content": "You evaluate immigration form conditions. Answer only 'yes' or 'no' based on the user data provided.",
                    },
                    {
                        "role": "user",
                        "content": f"User data:\n{user_context}\n\nQuestion: {question}\n\nAnswer yes or no:",
                    },
                ],
                model="openai/gpt-4o-mini",
                temperature=0,
                max_tokens=10,
            )
            answer = completion.choices[0].message.content.strip().lower()
            return "yes" if "yes" in answer else "no"
        except Exception as e:
            print(f"Dedalus branch evaluation error: {e}")
            return "no"

    def _build_tools(self, memory_tools: list | None = None) -> list:
        """Build the tool functions for the DedalusRunner.

        Tools are plain Python functions with docstrings — the SDK
        auto-generates OpenAI-compatible function schemas via introspection.
        """

        def lookup_form_field(field_name: str, form_type: str = "") -> str:
            """Look up common immigration form field requirements and formatting rules."""
            field_rules = {
                "name": "Use EXACTLY as shown on passport. Last name, First name, Middle name.",
                "date_of_birth": "Format: MM/DD/YYYY",
                "passport_number": "Include all characters, no spaces",
                "a_number": "9-digit USCIS Alien Registration Number, if applicable. Write N/A if none.",
                "ssn": "XXX-XX-XXXX format. Write N/A if not yet issued.",
                "address": "Include apartment/suite number. Use current US address.",
                "employer": "Full legal name of employer as registered with IRS.",
                "ein": "9-digit Employer Identification Number: XX-XXXXXXX",
                "filing_fee": "Check current USCIS fee schedule. Include fee waiver if applicable.",
            }
            for key, rule in field_rules.items():
                if key in field_name.lower():
                    return json.dumps({"field": field_name, "rule": rule})
            return json.dumps({"field": field_name, "rule": "Follow standard USCIS formatting guidelines."})

        def check_document_requirements(filing_type: str) -> str:
            """Check what documents are required for a specific filing type."""
            config = FORM_CONFIGS.get(filing_type, {})
            docs = config.get("required_docs", [])
            return json.dumps({"filing_type": filing_type, "required_documents": docs})

        # Capture self for evaluate_branch access
        orchestrator = self

        def evaluate_conditional(question: str, user_data: str) -> str:
            """Evaluate a yes/no conditional question based on user data. Returns the branch decision."""
            answer = orchestrator.evaluate_branch(question, user_data)
            return json.dumps({"question": question, "answer": answer})

        tools = [lookup_form_field, check_document_requirements, evaluate_conditional]

        if memory_tools:
            tools.extend(memory_tools)

        return tools

    def _classify_step(self, step_name: str) -> str:
        """Classify a step to determine which model/tool to use."""
        step_lower = step_name.lower()
        if "navigate" in step_lower or "portal" in step_lower:
            return "browser_action"
        elif "memory" in step_lower or "load" in step_lower or "profile" in step_lower:
            return "memory_lookup"
        elif "upload" in step_lower or "document" in step_lower:
            return "document_action"
        elif "review" in step_lower or "validate" in step_lower:
            return "review_action"
        elif "fill" in step_lower or "enter" in step_lower:
            return "form_fill"
        else:
            return "generic_action"

    def _get_model_for_step(self, step_name: str) -> str:
        """Select the optimal model for a step type (used for UI display)."""
        step_type = self._classify_step(step_name)
        model_map = {
            "browser_action": "openai/gpt-4o",
            "memory_lookup": "openai/gpt-4o-mini",
            "document_action": "openai/gpt-4o",
            "review_action": "openai/gpt-4o",
            "form_fill": "openai/gpt-4o",
            "generic_action": "openai/gpt-4o-mini",
        }
        return model_map.get(step_type, "openai/gpt-4o")

    def _get_conditional_branches(self, filing_type: str) -> list[dict]:
        """Define conditional branches based on form type."""
        common_branches = [
            {
                "condition": "previous_visa_denied",
                "question": "Have you ever been denied a U.S. visa?",
                "true_path": "additional_denial_explanation",
                "false_path": "continue",
            },
            {
                "condition": "previous_immigration_violation",
                "question": "Have you ever violated U.S. immigration law?",
                "true_path": "violation_details_section",
                "false_path": "continue",
            },
        ]

        type_specific = {
            "H-1B": [
                {
                    "condition": "cap_exempt",
                    "question": "Is this petition cap-exempt?",
                    "true_path": "skip_lottery_section",
                    "false_path": "lottery_registration",
                },
                {
                    "condition": "change_of_employer",
                    "question": "Is this a change of employer?",
                    "true_path": "previous_h1b_details",
                    "false_path": "new_petition_path",
                },
            ],
            "H-4": [
                {
                    "condition": "ead_eligible",
                    "question": "Does the H-1B holder have an approved I-140?",
                    "true_path": "concurrent_ead_filing",
                    "false_path": "h4_only_path",
                },
            ],
            "I-130": [
                {
                    "condition": "spouse_petition",
                    "question": "Is this petition for a spouse?",
                    "true_path": "marriage_evidence_section",
                    "false_path": "other_relative_section",
                },
            ],
            "I-485": [
                {
                    "condition": "concurrent_filing",
                    "question": "Are you filing I-485 concurrently with I-140?",
                    "true_path": "concurrent_filing_section",
                    "false_path": "standalone_filing",
                },
                {
                    "condition": "military_service",
                    "question": "Have you served in the U.S. military?",
                    "true_path": "military_details",
                    "false_path": "continue",
                },
            ],
        }

        return common_branches + type_specific.get(filing_type, [])

    async def close(self):
        pass  # SDK client doesn't need explicit cleanup
