"""
UrDoc Analysis Routes
Handles all /api/analyze endpoints for medical input processing.
"""

import os
import uuid
import base64
import tempfile
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, UploadFile, Form, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from models.input_type_detector import InputTypeDetector
from models.image_classifier import ImageClassifier
from models.document_analyzer import DocumentAnalyzer
from services.llm_service import LLMService
from services.gradcam_service import GradCAMService

router = APIRouter()

# ─── Lazy-loaded singletons ───────────────────────────────────────────────────
_detector = None
_img_classifier = None
_doc_analyzer = None
_llm_service = None
_gradcam_service = None


def get_detector():
    global _detector
    if _detector is None:
        _detector = InputTypeDetector()
    return _detector


def get_img_classifier():
    global _img_classifier
    if _img_classifier is None:
        _img_classifier = ImageClassifier()
    return _img_classifier


def get_doc_analyzer():
    global _doc_analyzer
    if _doc_analyzer is None:
        _doc_analyzer = DocumentAnalyzer()
    return _doc_analyzer


def get_llm():
    global _llm_service
    if _llm_service is None:
        _llm_service = LLMService()
    return _llm_service


def get_gradcam():
    global _gradcam_service
    if _gradcam_service is None:
        _gradcam_service = GradCAMService()
    return _gradcam_service


# ─── Response Models ──────────────────────────────────────────────────────────
class AnalysisResponse(BaseModel):
    request_id: str
    input_type: str
    verdict: str                    # "AFFECTED" | "NOT AFFECTED"
    disease: Optional[str]
    confidence: float               # 0.0 - 1.0
    severity: str                   # "Normal" | "Mild" | "Moderate" | "Severe"
    findings: list[str]
    synopsis: str
    specialist: str
    next_steps: list[str]
    heatmap_base64: Optional[str]   # Grad-CAM image for image inputs
    lab_values: Optional[list[dict]] # For document inputs
    disclaimer: str


DISCLAIMER = (
    "⚠️ UrDoc is an AI-assisted analysis tool for educational and research purposes only. "
    "This output is NOT a substitute for professional medical diagnosis, advice, or treatment. "
    "Always consult a qualified healthcare professional."
)


# ─── Main Analyze Endpoint ────────────────────────────────────────────────────
@router.post("/analyze", response_model=AnalysisResponse)
async def analyze(
    file: UploadFile = File(...),
    patient_age: Optional[int] = Form(None),
    patient_gender: Optional[str] = Form(None),
    symptoms: Optional[str] = Form(None),
):
    """
    Main analysis endpoint.
    Accepts any medical file and returns a full diagnostic report.
    """
    # ── Validate file ────────────────────────────────────────────────────────
    allowed_types = {
        "image/jpeg", "image/png", "image/jpg",
        "application/pdf", "text/plain", "text/csv",
    }
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type: {file.content_type}. "
                   f"Supported: JPG, PNG, PDF, TXT, CSV",
        )

    max_size = int(os.getenv("MAX_FILE_SIZE_MB", 10)) * 1024 * 1024
    content = await file.read()
    if len(content) > max_size:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Maximum size: {os.getenv('MAX_FILE_SIZE_MB', 10)} MB",
        )

    request_id = str(uuid.uuid4())[:8].upper()

    # ── Save temp file ────────────────────────────────────────────────────────
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        # ── Step 1: Auto-detect input type ──────────────────────────────────
        detector = get_detector()
        input_type = detector.detect(tmp_path, file.content_type)

        patient_ctx = {
            "age": patient_age,
            "gender": patient_gender,
            "symptoms": symptoms,
        }

        # ── Step 2: Route to correct pipeline ───────────────────────────────
        image_result = None
        doc_result = None
        heatmap_b64 = None

        is_image = file.content_type in {"image/jpeg", "image/png", "image/jpg"}

        if is_image:
            # ── Image Pipeline ────────────────────────────────────────────
            classifier = get_img_classifier()
            image_result = classifier.classify(tmp_path, input_type)

            # Grad-CAM
            gradcam = get_gradcam()
            heatmap_img = gradcam.generate(tmp_path, input_type, classifier.last_model)
            if heatmap_img is not None:
                heatmap_b64 = _img_to_base64(heatmap_img)

        else:
            # ── Document Pipeline ─────────────────────────────────────────
            doc_analyzer = get_doc_analyzer()
            doc_result = doc_analyzer.analyze(tmp_path)

        # ── Step 3: LLM + RAG Synthesis ─────────────────────────────────────
        llm = get_llm()
        synthesis = llm.synthesize(
            input_type=input_type,
            image_result=image_result,
            doc_result=doc_result,
            patient_context=patient_ctx,
        )

        # ── Build Response ───────────────────────────────────────────────────
        return AnalysisResponse(
            request_id=request_id,
            input_type=input_type,
            verdict=synthesis["verdict"],
            disease=synthesis.get("disease"),
            confidence=synthesis["confidence"],
            severity=synthesis["severity"],
            findings=synthesis["findings"],
            synopsis=synthesis["synopsis"],
            specialist=synthesis["specialist"],
            next_steps=synthesis["next_steps"],
            heatmap_base64=heatmap_b64,
            lab_values=doc_result.get("lab_values") if doc_result else None,
            disclaimer=DISCLAIMER,
        )

    finally:
        os.unlink(tmp_path)


def _img_to_base64(img) -> str:
    """Convert a PIL image or numpy array to base64 string."""
    import io
    from PIL import Image
    import numpy as np

    if isinstance(img, np.ndarray):
        img = Image.fromarray(img)
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode("utf-8")
