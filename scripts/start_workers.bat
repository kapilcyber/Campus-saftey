@echo off
cd /d %~dp0backend
start "API" cmd /k ".venv\Scripts\activate && uvicorn app.main:app --reload --port 8000"
start "Camera" cmd /k ".venv\Scripts\activate && python -m app.workers.camera_ingest_worker"
start "Detection" cmd /k ".venv\Scripts\activate && python -m app.workers.detection_worker"
start "Face" cmd /k ".venv\Scripts\activate && python -m app.workers.face_worker"
start "Alerts" cmd /k ".venv\Scripts\activate && python -m app.workers.alert_worker"
echo Workers started. Run frontend separately: cd frontend && npm run dev
