"""Migrate YOLOv5 fire/smoke labels to YOLOv8 dataset layout."""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path


def migrate(source: Path, dest: Path) -> None:
    """Copy images/labels from yolov5-fire-smoke cocolike layout to YOLOv8 structure."""
    for split in ("train", "val"):
        src_img = source / "images" / split
        src_lbl = source / "labels" / split
        if not src_img.exists():
            print(f"Skip {split}: {src_img} not found")
            continue
        (dest / "images" / split).mkdir(parents=True, exist_ok=True)
        (dest / "labels" / split).mkdir(parents=True, exist_ok=True)
        for img in src_img.glob("*"):
            if img.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                continue
            shutil.copy2(img, dest / "images" / split / img.name)
            lbl = src_lbl / f"{img.stem}.txt"
            if lbl.exists():
                shutil.copy2(lbl, dest / "labels" / split / lbl.name)
        print(f"Migrated {split}")


def write_yaml(dest: Path) -> None:
    yaml_content = f"""path: {dest.resolve().as_posix()}
train: images/train
val: images/val
names:
  0: fire
  1: smoke
nc: 2
"""
    (dest / "fire.yaml").write_text(yaml_content, encoding="utf-8")
    print(f"Wrote {dest / 'fire.yaml'}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--source",
        type=Path,
        default=Path("../sanskrituniversity/yolov5-fire-smoke-detect-python/data/yolodata/fire/cocolike"),
    )
    parser.add_argument("--dest", type=Path, default=Path("data/fire_yolov8"))
    args = parser.parse_args()
    args.dest.mkdir(parents=True, exist_ok=True)
    migrate(args.source, args.dest)
    write_yaml(args.dest)


if __name__ == "__main__":
    main()
