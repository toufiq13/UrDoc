"""
UrDoc — Train All Models
Fine-tunes DenseNet121 / ResNet50 on each disease dataset.

Usage:
    python train_all.py                   # train all
    python train_all.py --model chest     # train only chest xray model
    python train_all.py --epochs 20       # custom epoch count

Run AFTER: python download_datasets.py
"""

import os
import sys
import argparse
from pathlib import Path

import torch
import torch.nn as nn
from torch.utils.data import DataLoader, random_split
from torchvision import datasets, transforms, models
from torch.optim.lr_scheduler import CosineAnnealingLR

BASE_DIR    = Path(__file__).parent.parent
DATASET_DIR = BASE_DIR / "datasets"
WEIGHTS_DIR = BASE_DIR / "models_weights"
WEIGHTS_DIR.mkdir(exist_ok=True)

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
print(f"[Trainer] Using device: {DEVICE}")

# ─── Training configs per model ───────────────────────────────────────────────
MODEL_CONFIGS = {
    "chest": {
        "dataset_path": DATASET_DIR / "chest_xray_pneumonia" / "chest_xray",
        "output":       WEIGHTS_DIR / "chest_xray.pth",
        "arch":         "densenet121",
        "img_size":     224,
        "batch_size":   32,
        "lr":           1e-4,
    },
    "bone": {
        "dataset_path": DATASET_DIR / "bone_xray_mura",
        "output":       WEIGHTS_DIR / "bone_xray.pth",
        "arch":         "resnet50",
        "img_size":     224,
        "batch_size":   32,
        "lr":           1e-4,
    },
    "brain": {
        "dataset_path": DATASET_DIR / "brain_mri_tumor" / "Training",
        "output":       WEIGHTS_DIR / "brain_mri.pth",
        "arch":         "densenet121",
        "img_size":     224,
        "batch_size":   32,
        "lr":           5e-5,
    },
    "skin": {
        "dataset_path": DATASET_DIR / "skin_cancer",
        "output":       WEIGHTS_DIR / "skin.pth",
        "arch":         "densenet121",
        "img_size":     224,
        "batch_size":   16,
        "lr":           1e-4,
    },
    "ecg": {
        "dataset_path": DATASET_DIR / "ecg_arrhythmia",
        "output":       WEIGHTS_DIR / "ecg.pth",
        "arch":         "resnet50",
        "img_size":     224,
        "batch_size":   32,
        "lr":           1e-4,
    },
}

# ─── Transforms ───────────────────────────────────────────────────────────────
def get_transforms(img_size: int):
    train_tf = transforms.Compose([
        transforms.Resize((img_size, img_size)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomRotation(10),
        transforms.ColorJitter(brightness=0.2, contrast=0.2),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    val_tf = transforms.Compose([
        transforms.Resize((img_size, img_size)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    return train_tf, val_tf


def build_model(arch: str, num_classes: int) -> nn.Module:
    if arch == "densenet121":
        m = models.densenet121(weights=models.DenseNet121_Weights.IMAGENET1K_V1)
        m.classifier = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(m.classifier.in_features, num_classes),
        )
    elif arch == "resnet50":
        m = models.resnet50(weights=models.ResNet50_Weights.IMAGENET1K_V2)
        m.fc = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(m.fc.in_features, num_classes),
        )
    return m.to(DEVICE)


def train_model(name: str, cfg: dict, epochs: int):
    print(f"\n{'='*55}")
    print(f"  Training: {name.upper()}  →  {cfg['output'].name}")
    print(f"{'='*55}")

    if not cfg["dataset_path"].exists():
        print(f"  ❌ Dataset not found: {cfg['dataset_path']}")
        print(f"     Run: python download_datasets.py")
        return

    train_tf, val_tf = get_transforms(cfg["img_size"])

    # Load full dataset
    full_ds = datasets.ImageFolder(cfg["dataset_path"], transform=train_tf)
    num_classes = len(full_ds.classes)
    print(f"  Classes ({num_classes}): {full_ds.classes}")
    print(f"  Total samples: {len(full_ds)}")

    # 80/20 train/val split
    val_size  = int(0.2 * len(full_ds))
    train_size = len(full_ds) - val_size
    train_ds, val_ds = random_split(full_ds, [train_size, val_size])
    val_ds.dataset.transform = val_tf

    train_loader = DataLoader(train_ds, batch_size=cfg["batch_size"],
                              shuffle=True,  num_workers=2, pin_memory=True)
    val_loader   = DataLoader(val_ds,   batch_size=cfg["batch_size"],
                              shuffle=False, num_workers=2, pin_memory=True)

    model     = build_model(cfg["arch"], num_classes)
    optimizer = torch.optim.AdamW(model.parameters(), lr=cfg["lr"], weight_decay=1e-4)
    scheduler = CosineAnnealingLR(optimizer, T_max=epochs)
    criterion = nn.CrossEntropyLoss()

    best_val_acc = 0.0

    for epoch in range(1, epochs + 1):
        # ── Train ──────────────────────────────────────────────────────────
        model.train()
        running_loss = 0.0
        for imgs, labels in train_loader:
            imgs, labels = imgs.to(DEVICE), labels.to(DEVICE)
            optimizer.zero_grad()
            loss = criterion(model(imgs), labels)
            loss.backward()
            optimizer.step()
            running_loss += loss.item()
        scheduler.step()

        # ── Validate ───────────────────────────────────────────────────────
        model.eval()
        correct = total = 0
        with torch.no_grad():
            for imgs, labels in val_loader:
                imgs, labels = imgs.to(DEVICE), labels.to(DEVICE)
                preds = model(imgs).argmax(dim=1)
                correct += (preds == labels).sum().item()
                total   += labels.size(0)

        val_acc = correct / total
        avg_loss = running_loss / len(train_loader)
        marker = " ★" if val_acc > best_val_acc else ""
        print(f"  Epoch {epoch:02d}/{epochs}  loss={avg_loss:.4f}  val_acc={val_acc:.4f}{marker}")

        if val_acc > best_val_acc:
            best_val_acc = val_acc
            torch.save(model.state_dict(), cfg["output"])

    print(f"  ✅ Best val accuracy: {best_val_acc:.4f}")
    print(f"     Saved → {cfg['output']}")


def main():
    parser = argparse.ArgumentParser(description="UrDoc Model Trainer")
    parser.add_argument("--model",  default="all", choices=list(MODEL_CONFIGS.keys()) + ["all"])
    parser.add_argument("--epochs", type=int, default=15)
    args = parser.parse_args()

    targets = MODEL_CONFIGS if args.model == "all" else {args.model: MODEL_CONFIGS[args.model]}

    for name, cfg in targets.items():
        train_model(name, cfg, args.epochs)

    print("\n✅ All training complete. Weights saved to:", WEIGHTS_DIR)


if __name__ == "__main__":
    main()
