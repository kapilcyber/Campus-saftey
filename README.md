# Campus Safety Platform v2

Production-oriented campus safety system: attendance, visitor management, restricted zones, fire/smoke, crowd analytics, fall detection, and alert orchestration.

## Stack

- **Backend:** FastAPI, PostgreSQL, Redis
- **Frontend:** React + Vite + TypeScript
- **AI:** YOLOv8n (ultralytics), DeepFace, MediaPipe (pip)

## Prerequisites

- Python 3.10+
- Node.js 18+
- Docker (PostgreSQL + Redis)
- Local clones: `sanskrituniversity/ultralytics`, `sanskrituniversity/deepface`

## Quick Start

### 1. Infrastructure

```powershell
cd D:\imp\CampusSafety
copy .env.example .env
# Optional — when Docker Desktop is running:
docker compose up -d
```

Default `.env` uses **SQLite** (`campus.db`) so the API works without Docker. For production, set `DATABASE_URL=postgresql://campus:campus@localhost:5432/campus_safety` and start Redis.

### 2. Backend

```powershell
cd D:\imp\CampusSafety
python -m venv .venv
.\.venv\Scripts\activate
pip install -r backend\requirements.txt
pip install -e D:\imp\sanskrituniversity\ultralytics
pip install -e D:\imp\sanskrituniversity\deepface

cd backend
uvicorn app.main:app --reload --port 8000
```

### 3. AI pipeline

**From the UI (recommended):** Settings or Cameras → **Start pipeline** — starts camera ingest, YOLO detection, face recognition, and alert persistence in one click (requires Redis).

**CLI workers (optional):** use separate terminals only if you are not running the in-process pipeline from the API.

```powershell
cd D:\imp\CampusSafety\backend
python -m app.workers.camera_ingest_worker
python -m app.workers.detection_worker
python -m app.workers.face_worker
python -m app.workers.alert_worker
```

Do not run CLI ingest **and** UI pipeline at the same time.

### 4. Frontend

```powershell
cd D:\imp\CampusSafety\frontend
npm install
npm run dev
```

Open http://localhost:5173 — login: `admin` / `admin123`, `security` / `security123`, `faculty` / `faculty123`

## API

- Health: `GET /api/v1/health`
- Docs: http://localhost:8000/docs
- WebSocket alerts: `WS /api/v1/ws/alerts`
- Live camera: `WS /api/v1/ws/cameras/{external_id}/live`

## Fire/Smoke Training (Phase 2)

```powershell
python scripts\migrate_fire_dataset.py --source D:\imp\sanskrituniversity\yolov5-fire-smoke-detect-python\data\yolodata\fire\cocolike
python scripts\train_fire_yolov8.py --device cpu --epochs 10
```

## Violence Prototype (Phase 4 — evaluation only)

```powershell
python scripts\violence_prototype.py --source 0
```

## CPU Dev Notes

- Default `DEVICE=cpu` in `.env`
- Frame skip: every 3rd frame (`FRAME_SKIP=3`)
- DeepFace at 1 FPS on gate/classroom cameras
- Limit to 2–4 cameras on i5-1145G7 / 16GB RAM

## Project Layout

See plan v2 for full architecture. Key paths:

- `backend/app/services/` — business logic modules
- `backend/app/workers/` — camera ingest, detection, face, alert workers
- `backend/app/ai/` — YOLO, DeepFace, MediaPipe wrappers
- `config/` — cameras, zones, alert rules YAML
- `frontend/src/pages/` — Admin, Security, Faculty dashboards
