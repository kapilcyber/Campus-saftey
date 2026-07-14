import asyncio
import sys
import threading
from contextlib import asynccontextmanager
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import (
    alerts,
    analytics,
    approvals,
    attendance,
    audit,
    auth,
    cameras,
    compliance,
    dashboard,
    face,
    files,
    library,
    meetings,
    notifications,
    rooms,
    staff,
    students,
    visitors,
)
from app.bootstrap import init_db
from app.core.config import get_settings
from app.events.subscriber import EventSubscriber
from app.schemas import HealthOut

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    try:
        from app.ai import yolo_engine

        yolo_engine.get_yolo_model()
    except Exception as e:
        print(f"YOLO load warning: {e}")
    yield


app = FastAPI(
    title="Campus Safety Platform",
    version="3.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PREFIX = "/api/v1"
app.include_router(auth.router, prefix=PREFIX)
app.include_router(students.router, prefix=PREFIX)
app.include_router(staff.router, prefix=PREFIX)
app.include_router(visitors.router, prefix=PREFIX)
app.include_router(cameras.router, prefix=PREFIX)
app.include_router(cameras.zones_router, prefix=PREFIX)
app.include_router(attendance.router, prefix=PREFIX)
app.include_router(alerts.router, prefix=PREFIX)
app.include_router(analytics.router, prefix=PREFIX)
app.include_router(audit.router, prefix=PREFIX)
app.include_router(approvals.router, prefix=PREFIX)
app.include_router(notifications.router, prefix=PREFIX)
app.include_router(rooms.router, prefix=PREFIX)
app.include_router(meetings.router, prefix=PREFIX)
app.include_router(library.router, prefix=PREFIX)
app.include_router(face.router, prefix=PREFIX)
app.include_router(compliance.router, prefix=PREFIX)
app.include_router(dashboard.router, prefix=PREFIX)
app.include_router(files.router, prefix=PREFIX)


@app.get("/api/v1/health", response_model=HealthOut)
def health():
    db_status = "ok"
    redis_status = "ok"
    yolo_status = "ok"
    deepface_status = "ok"
    try:
        from app.core.database import engine

        with engine.connect() as conn:
            conn.execute(__import__("sqlalchemy").text("SELECT 1"))
    except Exception:
        db_status = "error"
    try:
        from app.events.publisher import get_redis

        get_redis().ping()
    except Exception:
        redis_status = "error"
    try:
        from app.ai import yolo_engine

        yolo_engine.get_yolo_model()
    except Exception:
        yolo_status = "error"
    try:
        from app.ai import deepface_engine

        deepface_engine._get_deepface()
    except Exception:
        deepface_status = "optional"
    pipeline = {}
    try:
        from app.services.ai_pipeline_service import AiPipelineService

        pipeline = AiPipelineService.get().status()
    except Exception:
        pipeline = {"detection": False, "face": False, "alerts": False, "running": False}
    return HealthOut(
        status="ok" if db_status == "ok" else "degraded",
        database=db_status,
        redis=redis_status,
        yolo=yolo_status,
        deepface=deepface_status,
        pipeline_detection=pipeline.get("detection", False),
        pipeline_face=pipeline.get("face", False),
        pipeline_alerts=pipeline.get("alerts", False),
    )


@app.websocket("/api/v1/ws/cameras/{camera_external_id}/live")
async def camera_live_ws(websocket: WebSocket, camera_external_id: str):
    import json

    await websocket.accept()
    sub = EventSubscriber()
    channel = f"frames:{camera_external_id}"
    sub.subscribe(channel)
    loop = asyncio.get_running_loop()
    stop = threading.Event()

    def redis_listener():
        while not stop.is_set():
            try:
                message = sub._pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
            except Exception:
                break
            if not message or message.get("type") != "message":
                continue
            try:
                data = json.loads(message["data"])
                frame_b64 = data.get("frame_b64")
                if frame_b64:
                    asyncio.run_coroutine_threadsafe(
                        websocket.send_json(
                            {"frame_b64": frame_b64, "timestamp": data.get("timestamp")}
                        ),
                        loop,
                    )
            except Exception:
                continue

    t = threading.Thread(target=redis_listener, daemon=True)
    t.start()
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        stop.set()
        try:
            sub.close()
        except Exception:
            pass
        t.join(timeout=2)


@app.websocket("/api/v1/ws/notifications")
async def notifications_ws(websocket: WebSocket):
    import json

    await websocket.accept()
    sub = EventSubscriber()
    sub.subscribe("events:notifications")
    loop = asyncio.get_running_loop()
    stop = threading.Event()

    def redis_listener():
        while not stop.is_set():
            try:
                message = sub._pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
            except Exception:
                break
            if not message or message.get("type") != "message":
                continue
            try:
                data = json.loads(message["data"])
                asyncio.run_coroutine_threadsafe(websocket.send_json(data), loop)
            except Exception:
                continue

    t = threading.Thread(target=redis_listener, daemon=True)
    t.start()
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        stop.set()
        try:
            sub.close()
        except Exception:
            pass
        t.join(timeout=2)


@app.get("/")
def root():
    return {"service": "Campus Safety Platform", "version": "3.0.0"}
