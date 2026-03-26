"""
UrDoc - LLM Service
Generates diagnostic verdict, synopsis, and recommendations using Gemini API.
"""

import os
import json
import re
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

# ─── Specialist mapping ───────────────────────────────────────────────────────
SPECIALIST_MAP = {
    "Chest X-ray":      "Pulmonologist",
    "Bone X-ray":       "Orthopedic Surgeon",
    "Brain MRI":        "Neurologist",
    "ECG":              "Cardiologist",
    "Skin Image":       "Dermatologist",
    "Blood Report PDF": "General Physician / Internist",
}


def _severity_from_confidence(confidence: float, is_affected: bool) -> str:
    if not is_affected:
        return "Normal"
    if confidence < 0.55:
        return "Mild"
    elif confidence < 0.75:
        return "Moderate"
    return "Severe"


def _build_prompt(input_type: str, image_result: Optional[dict],
                  doc_result: Optional[dict], patient_ctx: dict) -> str:
    """Build a structured prompt for the LLM."""

    patient_info = ""
    if patient_ctx.get("age"):
        patient_info += f"Age: {patient_ctx['age']}. "
    if patient_ctx.get("gender"):
        patient_info += f"Gender: {patient_ctx['gender']}. "
    if patient_ctx.get("symptoms"):
        patient_info += f"Reported symptoms: {patient_ctx['symptoms']}."

    findings_text = ""
    if image_result:
        disease = image_result.get("disease") or "No disease detected"
        confidence = image_result.get("confidence", 0)
        findings_text = (
            f"Image Analysis ({input_type}):\n"
            f"- Detected condition: {disease}\n"
            f"- Model confidence: {confidence:.0%}\n"
            f"- Affected: {'Yes' if image_result.get('is_affected') else 'No'}\n"
        )

    if doc_result:
        abnormal = doc_result.get("abnormal", [])
        ab_text = "\n".join(
            f"  - {v['name']}: {v['value']} {v['unit']} [{v['flag']}] (Normal: {v['reference_low']}-{v['reference_high']})"
            for v in abnormal
        ) or "  None"
        findings_text += (
            f"\nLab Report Analysis:\n"
            f"Abnormal values:\n{ab_text}\n"
            f"Suspected conditions: {', '.join(doc_result.get('diseases', [])) or 'None identified'}\n"
        )

    prompt = f"""You are UrDoc, an AI medical analysis assistant. Based on the following findings, generate a structured diagnostic summary.

Patient: {patient_info or 'No patient info provided'}
Input Type: {input_type}
Specialist: {SPECIALIST_MAP.get(input_type, 'General Physician')}

FINDINGS:
{findings_text}

Respond ONLY in valid JSON format (no markdown, no code blocks) with exactly these fields:
{{
  "verdict": "AFFECTED" or "NOT AFFECTED",
  "disease": "disease name or null",
  "confidence": number between 0 and 1,
  "severity": "Normal" or "Mild" or "Moderate" or "Severe",
  "findings": ["finding 1", "finding 2", ...],
  "synopsis": "3-4 sentence plain English summary for the patient",
  "specialist": "specialist type",
  "next_steps": ["step 1", "step 2", "step 3"]
}}

Rules:
- synopsis must be in plain English, avoiding medical jargon where possible
- findings should be specific and actionable (2-5 items)
- next_steps should be practical (2-4 items)
- Always include a reminder to consult a doctor as the last next_step
"""
    return prompt


class LLMService:
    """
    Synthesizes findings from image/document pipelines into a
    comprehensive diagnostic report using Gemini.
    """

    def __init__(self):
        self._gemini = None
        if GEMINI_API_KEY:
            self._init_gemini()
        else:
            print("[LLMService] No GEMINI_API_KEY found. Using rule-based fallback.")

    def _init_gemini(self):
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            self._gemini = genai.GenerativeModel("gemini-1.5-flash")
            print("[LLMService] Gemini initialized.")
        except Exception as e:
            print(f"[LLMService] Gemini init failed: {e}")

    def synthesize(self, input_type: str, image_result: Optional[dict],
                   doc_result: Optional[dict], patient_context: dict) -> dict:
        """
        Main synthesis method.
        Tries Gemini first, falls back to rule-based synthesis.
        """
        if self._gemini:
            try:
                return self._gemini_synthesize(input_type, image_result, doc_result, patient_context)
            except Exception as e:
                print(f"[LLMService] Gemini synthesis failed: {e}. Using fallback.")

        return self._rule_based_synthesis(input_type, image_result, doc_result)

    def _gemini_synthesize(self, input_type, image_result, doc_result, patient_ctx) -> dict:
        prompt = _build_prompt(input_type, image_result, doc_result, patient_ctx)
        response = self._gemini.generate_content(prompt)
        text = response.text.strip()

        # Strip markdown code fences if present
        text = re.sub(r"```json\s*|```\s*", "", text).strip()
        data = json.loads(text)
        return self._validate_response(data, input_type)

    def _rule_based_synthesis(self, input_type: str, image_result: Optional[dict],
                               doc_result: Optional[dict]) -> dict:
        """Fallback when Gemini is not available."""
        specialist = SPECIALIST_MAP.get(input_type, "General Physician")
        findings = []
        is_affected = False
        confidence = 0.5
        disease = None
        diseases_list = []

        if image_result:
            is_affected = image_result.get("is_affected", False)
            confidence = image_result.get("confidence", 0.5)
            disease = image_result.get("disease")
            if disease:
                findings.append(f"AI model detected {disease} with {confidence:.0%} confidence")
            else:
                findings.append(f"No disease pattern detected in {input_type}")

        if doc_result:
            abnormal = doc_result.get("abnormal", [])
            diseases_list = doc_result.get("diseases", [])
            is_affected = is_affected or len(abnormal) > 0
            for ab in abnormal[:4]:
                findings.append(f"{ab['name']}: {ab['value']} {ab['unit']} [{ab['flag']}]")

        if not findings:
            findings = ["Analysis completed — no significant abnormalities detected"]

        verdict = "AFFECTED" if is_affected else "NOT AFFECTED"
        severity = _severity_from_confidence(confidence, is_affected)

        conditions = []
        if disease:
            conditions.append(disease)
        conditions.extend(diseases_list)
        condition_str = conditions[0] if conditions else "No specific condition identified"

        synopsis = (
            f"The AI analysis of your {input_type} {'has identified potential signs of ' + condition_str if is_affected else 'did not detect significant abnormalities'}. "
            f"The model's confidence in this assessment is {confidence:.0%}. "
            f"Severity is rated as {severity}. "
            f"Please consult a {specialist} to confirm these findings and receive appropriate care."
        )

        return {
            "verdict": verdict,
            "disease": condition_str if is_affected else None,
            "confidence": confidence,
            "severity": severity,
            "findings": findings,
            "synopsis": synopsis,
            "specialist": specialist,
            "next_steps": [
                f"Schedule an appointment with a {specialist}",
                "Bring all recent reports and scans to your consultation",
                "Monitor symptoms and note any changes",
                "This AI analysis is not a final diagnosis — always consult a qualified doctor",
            ],
        }

    @staticmethod
    def _validate_response(data: dict, input_type: str) -> dict:
        """Ensure required fields exist in the LLM response."""
        specialist = SPECIALIST_MAP.get(input_type, "General Physician")
        return {
            "verdict":    data.get("verdict", "NOT AFFECTED"),
            "disease":    data.get("disease"),
            "confidence": float(data.get("confidence", 0.5)),
            "severity":   data.get("severity", "Normal"),
            "findings":   data.get("findings", []),
            "synopsis":   data.get("synopsis", "Analysis complete."),
            "specialist": data.get("specialist", specialist),
            "next_steps": data.get("next_steps", ["Consult a qualified healthcare professional"]),
        }
