"""
UrDoc - Grad-CAM Service
Generates heatmap overlays for visual explainability of image diagnoses.
"""

import os
import numpy as np
from typing import Optional
import torch
import torch.nn as nn
from PIL import Image
import torchvision.transforms as T

DEVICE = os.getenv("DEVICE", "cpu")

TRANSFORM = T.Compose([
    T.Resize((224, 224)),
    T.ToTensor(),
    T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])


class GradCAMService:
    """
    Generates Grad-CAM heatmaps for DenseNet121 and ResNet50.
    The heatmap highlights which regions of the image influenced the diagnosis.
    """

    def generate(self, image_path: str, input_type: str,
                 model: Optional[nn.Module]) -> Optional[np.ndarray]:
        """
        Generate a Grad-CAM heatmap overlay.
        Returns a numpy array (H, W, 3) in RGB, or None if it fails.
        """
        if model is None:
            return None

        try:
            # Try using the pytorch-grad-cam library first
            return self._gradcam_lib(image_path, model)
        except Exception as e:
            print(f"[GradCAM] Library method failed: {e}")
            try:
                # Fall back to manual implementation
                return self._gradcam_manual(image_path, model)
            except Exception as e2:
                print(f"[GradCAM] Manual method also failed: {e2}")
                return None

    def _gradcam_lib(self, image_path: str, model: nn.Module) -> np.ndarray:
        """Use pytorch-grad-cam library."""
        from pytorch_grad_cam import GradCAM
        from pytorch_grad_cam.utils.image import show_cam_on_image

        # Find last conv layer
        target_layer = self._find_target_layer(model)

        img_pil = Image.open(image_path).convert("RGB").resize((224, 224))
        rgb_img = np.array(img_pil) / 255.0
        input_tensor = TRANSFORM(img_pil).unsqueeze(0).to(DEVICE)

        cam = GradCAM(model=model, target_layers=[target_layer])
        grayscale_cam = cam(input_tensor=input_tensor)[0]
        overlay = show_cam_on_image(rgb_img, grayscale_cam, use_rgb=True)
        return overlay

    def _gradcam_manual(self, image_path: str, model: nn.Module) -> np.ndarray:
        """Manual Grad-CAM implementation as fallback."""
        target_layer = self._find_target_layer(model)

        img_pil = Image.open(image_path).convert("RGB").resize((224, 224))
        rgb_img = np.array(img_pil, dtype=np.float32) / 255.0
        input_tensor = TRANSFORM(img_pil).unsqueeze(0).to(DEVICE)
        input_tensor.requires_grad = True

        # Hooks
        gradients = []
        activations = []

        def save_gradient(grad):
            gradients.append(grad)

        def hook_fn(module, input, output):
            activations.append(output)
            output.register_hook(save_gradient)

        handle = target_layer.register_forward_hook(hook_fn)

        model.eval()
        output = model(input_tensor)
        pred_class = output.argmax(dim=1)
        score = output[0, pred_class]
        model.zero_grad()
        score.backward()
        handle.remove()

        if not gradients or not activations:
            return None

        grads = gradients[0].cpu().detach().numpy()[0]    # (C, H, W)
        acts  = activations[0].cpu().detach().numpy()[0]  # (C, H, W)

        weights = grads.mean(axis=(1, 2))  # (C,)
        cam = np.zeros(acts.shape[1:], dtype=np.float32)
        for i, w in enumerate(weights):
            cam += w * acts[i]

        cam = np.maximum(cam, 0)
        if cam.max() > 0:
            cam = cam / cam.max()

        # Resize to 224x224
        cam_img = Image.fromarray((cam * 255).astype(np.uint8)).resize((224, 224))
        cam_arr = np.array(cam_img) / 255.0

        # Colormap: apply jet
        overlay = self._apply_colormap(cam_arr, rgb_img)
        return (overlay * 255).astype(np.uint8)

    @staticmethod
    def _find_target_layer(model: nn.Module):
        """Find the last convolutional / dense block layer."""
        model_type = type(model).__name__.lower()

        if "densenet" in model_type:
            return model.features.denseblock4.denselayer16.conv2
        elif "resnet" in model_type:
            return model.layer4[-1]
        else:
            # Generic: return last Conv2d layer
            last_conv = None
            for module in model.modules():
                if isinstance(module, nn.Conv2d):
                    last_conv = module
            return last_conv

    @staticmethod
    def _apply_colormap(cam: np.ndarray, rgb_img: np.ndarray,
                        alpha: float = 0.5) -> np.ndarray:
        """Overlay jet colormap on the original image."""
        import matplotlib
        cmap = matplotlib.colormaps.get_cmap("jet")
        colored = cmap(cam)[:, :, :3]  # drop alpha
        overlay = alpha * colored + (1 - alpha) * rgb_img
        return np.clip(overlay, 0, 1)
