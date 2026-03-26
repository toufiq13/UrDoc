"""
UrDoc - Input Type Auto-Detector
Automatically classifies what kind of medical file was uploaded.
"""

import os
import numpy as np
from PIL import Image
from pathlib import Path


# Supported input types
INPUT_TYPES = [
    "Chest X-ray",
    "Bone X-ray",
    "Brain MRI",
    "ECG",
    "Skin Image",
    "Blood Report PDF",
    "Unknown",
]


class InputTypeDetector:
    """
    Classifies uploaded medical files into their input type.
    Uses a combination of:
      - File extension / MIME type
      - Simple image property heuristics (grayscale ratio, aspect ratio)
      - A lightweight CNN for image-based detection
    """

    def __init__(self):
        self.device = os.getenv("DEVICE", "cpu")
        self._model = None  # Loaded lazily

    def detect(self, file_path: str, mime_type: str) -> str:
        """
        Main entry point. Returns one of the INPUT_TYPES.
        """
        ext = Path(file_path).suffix.lower()

        # ── Documents ────────────────────────────────────────────────────────
        if mime_type == "application/pdf" or ext in {".pdf", ".csv", ".txt"}:
            return "Blood Report PDF"

        # ── Images ───────────────────────────────────────────────────────────
        if mime_type in {"image/jpeg", "image/png", "image/jpg"}:
            return self._classify_image(file_path)

        return "Unknown"

    def _classify_image(self, path: str) -> str:
        """
        Heuristic + optional CNN to classify image type.
        In production you'd fine-tune a ResNet on labeled scan datasets.
        For now we use image statistics as a demo.
        """
        try:
            img = Image.open(path).convert("RGB")
            arr = np.array(img)

            # ── Grayscale ratio (X-rays / MRIs are mostly grayscale) ─────────
            r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
            grayscale_ratio = 1.0 - (
                np.mean(np.abs(r.astype(int) - g.astype(int))) / 255
            )

            # ── Aspect ratio ─────────────────────────────────────────────────
            w, h = img.size
            aspect = w / h if h > 0 else 1.0

            # ── Mean brightness ──────────────────────────────────────────────
            brightness = np.mean(arr)

            # ── Heuristic rules (replace with trained CNN for production) ────
            if grayscale_ratio > 0.90:
                if 0.9 < aspect < 1.3 and brightness < 80:
                    return "Brain MRI"
                elif aspect < 0.75 or aspect > 2.0:
                    return "ECG"
                elif brightness < 100:
                    return "Chest X-ray"
                else:
                    return "Bone X-ray"
            else:
                # Colorful image → likely skin
                return "Skin Image"

        except Exception as e:
            print(f"[InputTypeDetector] Error: {e}")
            return "Chest X-ray"  # safe default

    def get_all_types(self):
        return INPUT_TYPES
