"""
UrDoc — Dataset Downloader
Run this script once to download all required training datasets.

Usage:
    python download_datasets.py

Requirements:
    pip install kaggle gdown requests tqdm

Kaggle Setup:
    1. Go to https://www.kaggle.com/settings/account
    2. Scroll to API section → Create New Token → downloads kaggle.json
    3. Place kaggle.json at:
       Windows : C:\\Users\\<YourName>\\.kaggle\\kaggle.json
       Linux/Mac: ~/.kaggle/kaggle.json
"""

import os
import sys
import zipfile
import shutil
from pathlib import Path

try:
    from tqdm import tqdm
    import requests
except ImportError:
    os.system(f"{sys.executable} -m pip install tqdm requests kaggle gdown --quiet")
    from tqdm import tqdm
    import requests

BASE = Path(__file__).parent.parent / "datasets"
BASE.mkdir(exist_ok=True)

# ─── Dataset Registry ─────────────────────────────────────────────────────────
DATASETS = {
    "chest_xray_pneumonia": {
        "name": "Chest X-ray (Pneumonia)",
        "source": "kaggle",
        "kaggle_id": "paultimothymooney/chest-xray-pneumonia",
        "dest": BASE / "chest_xray_pneumonia",
        "classes": ["NORMAL", "PNEUMONIA"],
        "size": "~2 GB",
    },
    "chest_xray_covid": {
        "name": "COVID-19 Radiography",
        "source": "kaggle",
        "kaggle_id": "tawsifurrahman/covid19-radiography-database",
        "dest": BASE / "chest_xray_covid",
        "classes": ["Normal", "COVID", "Lung_Opacity", "Viral Pneumonia"],
        "size": "~1.1 GB",
    },
    "bone_xray_mura": {
        "name": "MURA - Bone X-ray (Stanford)",
        "source": "kaggle",
        "kaggle_id": "cjinny/mura-v11",
        "dest": BASE / "bone_xray_mura",
        "classes": ["positive", "negative"],
        "size": "~400 MB",
    },
    "brain_mri_tumor": {
        "name": "Brain MRI Tumor Classification",
        "source": "kaggle",
        "kaggle_id": "sartajbhuvaji/brain-tumor-classification-mri",
        "dest": BASE / "brain_mri_tumor",
        "classes": ["glioma_tumor", "meningioma_tumor", "no_tumor", "pituitary_tumor"],
        "size": "~150 MB",
    },
    "skin_isic": {
        "name": "Skin Cancer ISIC",
        "source": "kaggle",
        "kaggle_id": "nodoubttome/skin-lesion-data-for-segmentation-and-classification",
        "dest": BASE / "skin_cancer",
        "classes": ["benign", "malignant"],
        "size": "~2.6 GB",
    },
    "ecg_arrhythmia": {
        "name": "ECG Arrhythmia",
        "source": "kaggle",
        "kaggle_id": "shayanfazeli/heartbeat",
        "dest": BASE / "ecg_arrhythmia",
        "classes": ["N", "S", "V", "F", "Q"],
        "size": "~250 MB",
    },
    "blood_diabetes": {
        "name": "Pima Indians Diabetes",
        "source": "kaggle",
        "kaggle_id": "uciml/pima-indians-diabetes-database",
        "dest": BASE / "blood_diabetes",
        "classes": ["0", "1"],
        "size": "< 1 MB",
    },
}


def check_kaggle():
    """Verify kaggle.json is available."""
    kaggle_dir = Path.home() / ".kaggle"
    kaggle_json = kaggle_dir / "kaggle.json"
    if not kaggle_json.exists():
        print("\n❌ kaggle.json not found!")
        print("   1. Go to https://www.kaggle.com/settings/account")
        print("   2. Click 'Create New Token' → downloads kaggle.json")
        print(f"   3. Move it to: {kaggle_json}")
        return False
    print("✅ Kaggle credentials found.")
    return True


def download_kaggle(dataset_id: str, dest: Path):
    """Download a Kaggle dataset."""
    import kaggle
    dest.mkdir(parents=True, exist_ok=True)
    print(f"   Downloading from Kaggle: {dataset_id}")
    kaggle.api.dataset_download_files(
        dataset_id,
        path=str(dest),
        unzip=True,
        quiet=False,
    )
    print(f"   ✅ Saved to {dest}")


def create_dataset_info(ds_key: str, info: dict):
    """Write a README inside each dataset folder."""
    readme = info["dest"] / "DATASET_INFO.txt"
    readme.parent.mkdir(parents=True, exist_ok=True)
    readme.write_text(
        f"Dataset: {info['name']}\n"
        f"Source : Kaggle — {info.get('kaggle_id', 'N/A')}\n"
        f"Classes: {', '.join(info['classes'])}\n"
        f"Size   : {info['size']}\n"
        f"\nUsed for: UrDoc AI Medical Diagnostic System\n"
    )


def main():
    print("=" * 60)
    print("  UrDoc — Dataset Downloader")
    print("=" * 60)
    print(f"\nDatasets will be saved to: {BASE}\n")

    if not check_kaggle():
        sys.exit(1)

    total = len(DATASETS)
    for i, (key, info) in enumerate(DATASETS.items(), 1):
        print(f"\n[{i}/{total}] {info['name']}  ({info['size']})")

        dest = info["dest"]
        if dest.exists() and any(dest.iterdir()):
            print(f"   ⏭  Already exists — skipping. Delete {dest} to re-download.")
            continue

        try:
            if info["source"] == "kaggle":
                download_kaggle(info["kaggle_id"], dest)
            create_dataset_info(key, info)
        except Exception as e:
            print(f"   ❌ Failed: {e}")
            print(f"      Manual download: https://www.kaggle.com/datasets/{info.get('kaggle_id', '')}")

    print("\n" + "=" * 60)
    print("✅ Dataset download complete!")
    print(f"   Location: {BASE}")
    print("\nNext step: Run  python train_all.py  to fine-tune the models.")
    print("=" * 60)


if __name__ == "__main__":
    main()
