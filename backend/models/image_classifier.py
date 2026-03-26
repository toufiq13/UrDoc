"""
UrDoc - Image Classifier
Disease detection from medical images using DenseNet121 / ViT.
"""

import os
import numpy as np
from PIL import Image

# Graceful ML imports
HAS_TORCH = False
try:
    import torch
    import torch.nn as nn
    import torchvision.transforms as T
    HAS_TORCH = True
except ImportError:
    pass

DEVICE = os.getenv("DEVICE", "cpu")

# ─── Disease configs per input type ──────────────────────────────────────────
DISEASE_CONFIGS = {
    "Chest X-ray": {
        "classes": [
            "No Finding", "Pneumonia", "Tuberculosis", "COVID-19",
            "Cardiomegaly", "Pleural Effusion",
        ],
        "model_arch": "densenet121",
        "weights": "models_weights/chest_xray.pth",
    },
    "Bone X-ray": {
        "classes": ["No Fracture", "Fracture", "Arthritis", "Osteoporosis"],
        "model_arch": "resnet50",
        "weights": "models_weights/bone_xray.pth",
    },
    "Brain MRI": {
        "classes": ["No Tumor", "Glioma Tumor", "Meningioma Tumor", "Pituitary Tumor"],
        "model_arch": "densenet121",
        "weights": "models_weights/brain_mri.pth",
    },
    "ECG": {
        "classes": ["Normal Sinus", "Arrhythmia", "Atrial Fibrillation", "Heart Attack Signs"],
        "model_arch": "resnet50",
        "weights": "models_weights/ecg.pth",
    },
    "Skin Image": {
        "classes": ["Benign", "Melanoma", "Basal Cell Carcinoma", "Squamous Cell Carcinoma"],
        "model_arch": "densenet121",
        "weights": "models_weights/skin.pth",
    },
}

# ─── Image transforms ─────────────────────────────────────────────────────────
TRANSFORM = T.Compose([
    T.Resize((224, 224)),
    T.ToTensor(),
    T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])


def _build_model(arch: str, num_classes: int) -> nn.Module:
    """Build a model with a custom classifier head."""
    if arch == "densenet121":
        from torchvision.models import densenet121, DenseNet121_Weights
        model = densenet121(weights=DenseNet121_Weights.IMAGENET1K_V1)
        in_features = model.classifier.in_features
        model.classifier = nn.Linear(in_features, num_classes)
    elif arch == "resnet50":
        from torchvision.models import resnet50, ResNet50_Weights
        model = resnet50(weights=ResNet50_Weights.IMAGENET1K_V2)
        in_features = model.fc.in_features
        model.fc = nn.Linear(in_features, num_classes)
    else:
        raise ValueError(f"Unknown architecture: {arch}")
    return model


class ImageClassifier:
    """
    Loads the appropriate model for the given input type
    and runs disease classification.
    """

    def __init__(self):
        self._model_cache: dict = {}
        self.last_model = None      # Stored for Grad-CAM access

    def classify(self, image_path: str, input_type: str) -> dict:
        """
        Classify a medical image.
        Returns dict with: disease, confidence, all_probabilities
        """
        config = DISEASE_CONFIGS.get(input_type)
        if config is None:
            return self._fallback_result(input_type)

        model = self._load_model(input_type, config)
        self.last_model = model

        # ── Preprocess ────────────────────────────────────────────────────────
        img = Image.open(image_path).convert("RGB")
        tensor = TRANSFORM(img).unsqueeze(0).to(DEVICE)

        # ── Inference ─────────────────────────────────────────────────────────
        model.eval()
        with torch.no_grad():
            logits = model(tensor)
            probs = torch.softmax(logits, dim=1)[0].cpu().numpy()

        top_idx = int(np.argmax(probs))
        top_class = config["classes"][top_idx]
        confidence = float(probs[top_idx])

        # Determine if "affected" (anything other than healthy class)
        healthy_labels = {"No Finding", "No Fracture", "No Tumor", "Normal Sinus", "Benign"}
        is_affected = top_class not in healthy_labels

        return {
            "disease": top_class if is_affected else None,
            "is_affected": is_affected,
            "confidence": confidence,
            "all_classes": config["classes"],
            "all_probs": probs.tolist(),
            "input_type": input_type,
        }

    def _load_model(self, input_type: str, config: dict) -> nn.Module:
        """Load model from cache or from disk."""
        if input_type in self._model_cache:
            return self._model_cache[input_type]

        num_classes = len(config["classes"])
        model = _build_model(config["model_arch"], num_classes)
        model = model.to(DEVICE)

        # Load fine-tuned weights if they exist
        weights_path = config["weights"]
        if os.path.exists(weights_path):
            try:
                state = torch.load(weights_path, map_location=DEVICE)
                model.load_state_dict(state)
                print(f"[ImageClassifier] Loaded weights: {weights_path}")
            except Exception as e:
                print(f"[ImageClassifier] Could not load weights: {e} — using ImageNet pretrained")
        else:
            print(f"[ImageClassifier] No weights at {weights_path} — using ImageNet pretrained")

        self._model_cache[input_type] = model
        return model

    def _fallback_result(self, input_type: str) -> dict:
        return {
            "disease": None,
            "is_affected": False,
            "confidence": 0.5,
            "all_classes": ["Unknown"],
            "all_probs": [1.0],
            "input_type": input_type,
        }
