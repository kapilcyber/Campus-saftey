"""Standalone camera ingest — same engine as API start/stop."""

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(BACKEND_ROOT))

from app.services.camera_ingest_service import run_forever

if __name__ == "__main__":
    run_forever()
