import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(BACKEND_ROOT))

from app.services.ai_pipeline_service import run_alert_loop
import threading


def main():
    stop = threading.Event()
    print("Alert worker started — listening to events:*")
    try:
        run_alert_loop(stop)
    except KeyboardInterrupt:
        stop.set()


if __name__ == "__main__":
    main()
