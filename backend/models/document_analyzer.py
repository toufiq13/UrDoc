"""
UrDoc - Document Analyzer
Extracts lab values from PDF reports using OCR + rule-based range checking.
"""

import re
from pathlib import Path
from typing import Optional


# ─── Normal Reference Ranges ─────────────────────────────────────────────────
# Format: "test_name": (low, high, unit, category)
REFERENCE_RANGES = {
    # Complete Blood Count
    "hemoglobin":       (12.0, 17.5,  "g/dL",    "CBC"),
    "hgb":              (12.0, 17.5,  "g/dL",    "CBC"),
    "hematocrit":       (36.0, 52.0,  "%",        "CBC"),
    "rbc":              (4.2,  5.9,   "M/μL",    "CBC"),
    "wbc":              (4.0,  11.0,  "K/μL",    "CBC"),
    "platelets":        (150,  400,   "K/μL",    "CBC"),
    "neutrophils":      (40,   75,    "%",        "CBC"),
    "lymphocytes":      (20,   45,    "%",        "CBC"),

    # Metabolic Panel
    "glucose":          (70,   100,   "mg/dL",   "Metabolic"),
    "sodium":           (136,  145,   "mEq/L",   "Metabolic"),
    "potassium":        (3.5,  5.1,   "mEq/L",   "Metabolic"),
    "chloride":         (98,   107,   "mEq/L",   "Metabolic"),
    "creatinine":       (0.6,  1.2,   "mg/dL",   "Kidney"),
    "urea":             (7,    20,    "mg/dL",   "Kidney"),
    "bun":              (7,    20,    "mg/dL",   "Kidney"),
    "uric_acid":        (2.4,  7.0,   "mg/dL",   "Kidney"),

    # Liver Function
    "alt":              (7,    56,    "U/L",     "Liver"),
    "ast":              (10,   40,    "U/L",     "Liver"),
    "alp":              (44,   147,   "U/L",     "Liver"),
    "bilirubin":        (0.1,  1.2,   "mg/dL",   "Liver"),
    "albumin":          (3.4,  5.4,   "g/dL",    "Liver"),
    "total_protein":    (6.3,  8.2,   "g/dL",    "Liver"),

    # Thyroid
    "tsh":              (0.4,  4.0,   "mIU/L",   "Thyroid"),
    "t3":               (80,   200,   "ng/dL",   "Thyroid"),
    "t4":               (5.0,  12.0,  "μg/dL",   "Thyroid"),
    "free_t4":          (0.8,  1.8,   "ng/dL",   "Thyroid"),

    # Lipid Panel
    "cholesterol":      (0,    200,   "mg/dL",   "Lipid"),
    "ldl":              (0,    100,   "mg/dL",   "Lipid"),
    "hdl":              (40,   60,    "mg/dL",   "Lipid"),
    "triglycerides":    (0,    150,   "mg/dL",   "Lipid"),

    # Diabetes
    "hba1c":            (0,    5.7,   "%",        "Diabetes"),
    "fasting_glucose":  (70,   100,   "mg/dL",   "Diabetes"),
    "insulin":          (2,    25,    "μIU/mL",  "Diabetes"),
}


# ─── Disease mapping from abnormal findings ───────────────────────────────────
def _map_findings_to_diseases(abnormal: list[dict]) -> list[str]:
    diseases = []
    names = {v["name"].lower() for v in abnormal}

    if "hemoglobin" in names or "hgb" in names:
        for v in abnormal:
            if v["name"].lower() in ("hemoglobin", "hgb") and v["flag"] == "Low":
                diseases.append("Anemia (low hemoglobin)")
                break

    if "glucose" in names or "hba1c" in names or "fasting_glucose" in names:
        for v in abnormal:
            if v["name"].lower() in ("glucose", "hba1c", "fasting_glucose") and v["flag"] == "High":
                diseases.append("Diabetes / Hyperglycemia")
                break

    if "tsh" in names:
        for v in abnormal:
            if v["name"].lower() == "tsh":
                if v["flag"] == "High":
                    diseases.append("Hypothyroidism")
                elif v["flag"] == "Low":
                    diseases.append("Hyperthyroidism")
                break

    if "creatinine" in names or "urea" in names or "bun" in names:
        for v in abnormal:
            if v["name"].lower() in ("creatinine", "urea", "bun") and v["flag"] == "High":
                diseases.append("Kidney Dysfunction")
                break

    if "alt" in names or "ast" in names or "bilirubin" in names:
        for v in abnormal:
            if v["name"].lower() in ("alt", "ast", "bilirubin") and v["flag"] == "High":
                diseases.append("Liver Function Abnormality")
                break

    if "cholesterol" in names or "ldl" in names:
        for v in abnormal:
            if v["name"].lower() in ("cholesterol", "ldl") and v["flag"] == "High":
                diseases.append("Hypercholesterolemia / Cardiovascular Risk")
                break

    return list(set(diseases))


class DocumentAnalyzer:
    """
    Extracts and analyzes lab values from PDF reports.
    Uses OCR (Tesseract) for PDF text extraction,
    then regex + reference ranges to flag abnormal values.
    """

    def analyze(self, file_path: str) -> dict:
        ext = Path(file_path).suffix.lower()

        if ext == ".pdf":
            text = self._extract_pdf(file_path)
        elif ext in {".txt", ".csv"}:
            with open(file_path, "r", errors="ignore") as f:
                text = f.read()
        else:
            text = ""

        lab_values = self._parse_lab_values(text)
        abnormal = [v for v in lab_values if v["flag"] != "Normal"]
        diseases = _map_findings_to_diseases(abnormal)

        return {
            "lab_values": lab_values,
            "abnormal": abnormal,
            "diseases": diseases,
            "raw_text": text[:500],  # first 500 chars for context
        }

    def _extract_pdf(self, path: str) -> str:
        """Extract text from PDF using PyMuPDF first, fallback to Tesseract."""
        text = ""

        # Method 1: PyMuPDF (fast, works for digital PDFs)
        try:
            import fitz  # PyMuPDF
            doc = fitz.open(path)
            for page in doc:
                text += page.get_text()
            doc.close()
            if text.strip():
                return text
        except Exception as e:
            print(f"[DocAnalyzer] PyMuPDF failed: {e}")

        # Method 2: Tesseract OCR (for scanned PDFs)
        try:
            import pytesseract
            from PIL import Image
            import fitz
            
            # Simple check if tesseract is installed
            pytesseract.get_tesseract_version()

            doc = fitz.open(path)
            for page_num in range(len(doc)):
                page = doc[page_num]
                pix = page.get_pixmap(dpi=200)
                img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                text += pytesseract.image_to_string(img)
            doc.close()
        except Exception as e:
            print(f"[DocAnalyzer] Tesseract failed or not installed: {e}")

        return text

    def _parse_lab_values(self, text: str) -> list[dict]:
        """
        Parse lab values from raw text using regex patterns.
        Matches: "TestName : VALUE unit" or "TestName VALUE unit"
        """
        results = []
        text_lower = text.lower()

        # Pattern: word(s) followed by optional : or = then number then optional unit
        pattern = re.compile(
            r"([a-z][a-z0-9\s_/\(\)]{1,30}?)\s*[:\-=]?\s*(\d+\.?\d*)\s*([a-z%μ/]+)?",
            re.IGNORECASE,
        )

        for match in pattern.finditer(text):
            raw_name = match.group(1).strip().lower()
            raw_name = re.sub(r"\s+", "_", raw_name).strip("_")
            value_str = match.group(2)
            unit = match.group(3) or ""

            # Check if this test name is in our reference ranges
            matched_key = None
            for ref_key in REFERENCE_RANGES:
                if ref_key in raw_name or raw_name in ref_key:
                    matched_key = ref_key
                    break

            if matched_key:
                try:
                    value = float(value_str)
                    low, high, ref_unit, category = REFERENCE_RANGES[matched_key]
                    flag = self._flag_value(value, low, high)

                    results.append({
                        "name": matched_key.replace("_", " ").title(),
                        "value": value,
                        "unit": unit or ref_unit,
                        "reference_low": low,
                        "reference_high": high,
                        "flag": flag,
                        "category": category,
                    })
                except ValueError:
                    continue

        # Deduplicate by name
        seen = set()
        unique = []
        for r in results:
            if r["name"] not in seen:
                seen.add(r["name"])
                unique.append(r)

        return unique

    @staticmethod
    def _flag_value(value: float, low: float, high: float) -> str:
        if value < low:
            return "Low"
        elif value > high:
            return "High"
        return "Normal"
