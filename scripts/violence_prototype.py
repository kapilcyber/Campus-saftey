"""
Phase 4 violence detection prototype using MobileNetV3 backbone.
Evaluation-only — not for production deployment without custom fight dataset.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn as nn
from torchvision import transforms

# Add mobilenetv3.pytorch from sanskrituniversity (reference only)
MOBILENET_ROOT = Path(__file__).resolve().parents[2] / "sanskrituniversity" / "mobilenetv3.pytorch"
sys.path.insert(0, str(MOBILENET_ROOT))

try:
    from mobilenetv3 import mobilenetv3_small
except ImportError:
    mobilenetv3_small = None


class ViolenceClassifier(nn.Module):
    def __init__(self, num_classes: int = 2):
        super().__init__()
        if mobilenetv3_small is None:
            raise RuntimeError("mobilenetv3.pytorch not found")
        self.backbone = mobilenetv3_small()
        in_features = self.backbone.classifier[-1].in_features
        self.backbone.classifier = nn.Sequential(
            nn.Linear(in_features, 128),
            nn.Hardswish(),
            nn.Dropout(0.2),
            nn.Linear(128, num_classes),
        )

    def forward(self, x):
        return self.backbone(x)


def predict_frame(model: nn.Module, frame_bgr: np.ndarray, device: str = "cpu") -> dict:
    transform = transforms.Compose(
        [
            transforms.ToPILImage(),
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ]
    )
    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    tensor = transform(rgb).unsqueeze(0).to(device)
    model.eval()
    with torch.no_grad():
        logits = model(tensor)
        probs = torch.softmax(logits, dim=1)[0]
    violence_prob = float(probs[1]) if probs.numel() > 1 else float(probs[0])
    return {"is_violence": violence_prob > 0.7, "confidence": violence_prob}


def main():
    parser = argparse.ArgumentParser(description="Violence prototype evaluator")
    parser.add_argument("--source", default="0", help="Video file or camera index")
    parser.add_argument("--weights", type=Path, help="Optional fine-tuned weights")
    args = parser.parse_args()

    device = "cpu"
    model = ViolenceClassifier()
    if args.weights and args.weights.exists():
        model.load_state_dict(torch.load(args.weights, map_location=device))
    else:
        print("WARNING: Using random weights — prototype only. Train on fight dataset before evaluation.")
    model.to(device)

    source = int(args.source) if args.source.isdigit() else args.source
    cap = cv2.VideoCapture(source)
    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break
        result = predict_frame(model, frame, device)
        label = f"violence={result['confidence']:.2f}"
        color = (0, 0, 255) if result["is_violence"] else (0, 255, 0)
        cv2.putText(frame, label, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 1, color, 2)
        cv2.imshow("Violence Prototype (Phase 4)", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break
    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
