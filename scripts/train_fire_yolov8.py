"""Fine-tune YOLOv8n on fire/smoke dataset (CPU-friendly small epochs for dev)."""

from __future__ import annotations

import argparse
from pathlib import Path

from ultralytics import YOLO


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=Path("data/fire_yolov8/fire.yaml"))
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--batch", type=int, default=4)
    parser.add_argument("--device", type=str, default="cpu")
    parser.add_argument("--output", type=Path, default=Path("models/yolov8n-fire-smoke.pt"))
    args = parser.parse_args()

    if not args.data.exists():
        raise SystemExit(f"Dataset config not found: {args.data}. Run migrate_fire_dataset.py first.")

    model = YOLO("yolov8n.pt")
    results = model.train(
        data=str(args.data),
        epochs=args.epochs,
        imgsz=640,
        batch=args.batch,
        device=args.device,
        project="training/runs",
        name="fire_smoke",
    )
    best = Path(results.save_dir) / "weights" / "best.pt"
    if best.exists():
        args.output.parent.mkdir(parents=True, exist_ok=True)
        import shutil

        shutil.copy2(best, args.output)
        print(f"Saved {args.output}")
    else:
        print("Training complete; check training/runs/fire_smoke/weights/")


if __name__ == "__main__":
    main()
