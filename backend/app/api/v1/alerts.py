from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.database import SessionLocal, get_db
from app.events.subscriber import EventSubscriber
from app.models import UserRole
from app.schemas import AlertOut, IncidentCreate, IncidentOut
from app.services.alert_service import AlertService

router = APIRouter(tags=["alerts"])


@router.get("/alerts", response_model=list[AlertOut])
def list_alerts(
    status: str | None = None,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    alerts = AlertService(db).list_alerts(status=status)
    return [
        AlertOut(
            id=a.id,
            alert_type=a.alert_type,
            severity=a.severity,
            message=a.message,
            status=a.status,
            camera_id=a.camera_id,
            zone_id=a.zone_id,
            created_at=a.created_at,
            metadata_json=a.metadata_json,
        )
        for a in alerts
    ]


@router.put("/alerts/{alert_id}/acknowledge", response_model=AlertOut)
def acknowledge_alert(
    alert_id: UUID,
    db: Session = Depends(get_db),
    user: UserRole = Depends(require_roles("admin", "security")),
):
    alert = AlertService(db).acknowledge(alert_id, user.id)
    if not alert:
        raise HTTPException(404, "Not found")
    return AlertOut(
        id=alert.id,
        alert_type=alert.alert_type,
        severity=alert.severity,
        message=alert.message,
        status=alert.status,
        camera_id=alert.camera_id,
        zone_id=alert.zone_id,
        created_at=alert.created_at,
        metadata_json=alert.metadata_json,
    )


@router.get("/incidents", response_model=list[IncidentOut])
def list_incidents(
    status: str | None = None,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    return AlertService(db).list_incidents(status=status)


@router.post("/incidents", response_model=IncidentOut)
def create_incident(
    body: IncidentCreate,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    return AlertService(db).create_incident(body.model_dump())


@router.post("/incidents/{incident_id}/resolve", response_model=IncidentOut)
def resolve_incident(
    incident_id: UUID,
    notes: str | None = None,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    incident = AlertService(db).resolve_incident(incident_id, notes)
    if not incident:
        raise HTTPException(404, "Not found")
    return incident


@router.websocket("/ws/alerts")
async def alerts_ws(websocket: WebSocket):
    import asyncio
    import json
    import threading

    await websocket.accept()
    sub = EventSubscriber()
    sub.subscribe("events:alert")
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
