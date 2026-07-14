from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import Camera, Zone
from app.schemas import CameraCreate, CameraHealthOut, CameraOut, CameraUpdate, ZoneCreate, ZoneOut
from app.services.approval_service import ApprovalService
from app.services.camera_service import CameraService
from app.services.camera_ingest_service import CameraIngestService
from app.services.ai_pipeline_service import AiPipelineService
from app.services.crowd_service import CrowdService

router = APIRouter(prefix="/cameras", tags=["cameras"])
zones_router = APIRouter(prefix="/zones", tags=["zones"])


@zones_router.get("", response_model=list[ZoneOut])
def list_zones(db: Session = Depends(get_db), _user=Depends(require_roles("admin", "security"))):
    return db.query(Zone).all()


@zones_router.post("", response_model=ZoneOut)
def create_zone(
    body: ZoneCreate,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    zone = Zone(
        external_id=body.external_id,
        name=body.name,
        zone_type=body.zone_type,
        polygon_coords=body.polygon_coords,
        max_occupancy=body.max_occupancy,
        is_restricted=body.is_restricted,
        allowed_roles=body.allowed_roles,
    )
    db.add(zone)
    db.commit()
    db.refresh(zone)
    return zone


@zones_router.get("/{zone_id}/occupancy")
def zone_occupancy(
    zone_id: UUID,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    return CrowdService(db).get_zone_occupancy(str(zone_id))


@router.get("", response_model=list[CameraOut])
def list_cameras(db: Session = Depends(get_db), _user=Depends(require_roles("admin", "security"))):
    return CameraService(db).list_cameras()


@router.post("", response_model=CameraOut)
def create_camera(
    body: CameraCreate,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    zone = db.query(Zone).filter(Zone.external_id == body.zone_external_id).first()
    if not zone:
        raise HTTPException(400, "Zone not found")
    cam = CameraService(db).create(body.model_dump(), zone, pending_approval=True)
    ApprovalService(db).create_request(
        entity_type="camera",
        entity_id=cam.id,
        requested_by=user.id,
        metadata={"name": cam.name, "external_id": cam.external_id},
    )
    db.commit()
    db.refresh(cam)
    return cam


@router.put("/{camera_id}", response_model=CameraOut)
def update_camera(
    camera_id: UUID,
    body: CameraUpdate,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    zone = None
    if body.zone_external_id:
        zone = db.query(Zone).filter(Zone.external_id == body.zone_external_id).first()
        if not zone:
            raise HTTPException(400, "Zone not found")
    data = body.model_dump(exclude_unset=True)
    if body.zone_external_id and zone:
        data["zone_id"] = zone.id
    data.pop("zone_external_id", None)
    cam = CameraService(db).update_camera(camera_id, data)
    if not cam:
        raise HTTPException(404, "Not found")
    return cam


@router.put("/{camera_id}/approve", response_model=CameraOut)
def approve_camera(
    camera_id: UUID,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    cam = CameraService(db).get(camera_id)
    if not cam:
        raise HTTPException(404, "Not found")
    cam.approval_status = "approved"
    cam.is_active = True
    db.commit()
    db.refresh(cam)
    return cam


@router.get("/health", response_model=CameraHealthOut)
def cameras_health(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    total = db.query(Camera).count()
    online = db.query(Camera).filter(Camera.status == "online").count()
    offline = db.query(Camera).filter(Camera.status == "offline").count()
    degraded = db.query(Camera).filter(Camera.status == "degraded").count()
    pending = db.query(Camera).filter(Camera.approval_status == "pending").count()
    return CameraHealthOut(total=total, online=online, offline=offline, degraded=degraded, pending_approval=pending)


def _full_pipeline_status() -> dict:
    ingest = CameraIngestService.get().status()
    pipeline = AiPipelineService.get().status()
    return {
        "ingest": ingest["running"],
        "running": ingest["running"],
        "active_streams": ingest["active_streams"],
        "stream_count": ingest["stream_count"],
        "detection": pipeline["detection"],
        "face": pipeline["face"],
        "alerts": pipeline["alerts"],
        "pipeline_running": pipeline["running"],
    }


@router.get("/ingest/status")
def ingest_status(_user=Depends(require_roles("admin", "security"))):
    return _full_pipeline_status()


@router.post("/ingest/start")
def ingest_start(_user=Depends(require_roles("admin"))):
    CameraIngestService.get().start()
    AiPipelineService.get().start_all()
    return _full_pipeline_status()


@router.post("/ingest/stop")
def ingest_stop(_user=Depends(require_roles("admin"))):
    AiPipelineService.get().stop_all()
    CameraIngestService.get().stop()
    return _full_pipeline_status()


@router.get("/pipeline/status")
def pipeline_status(_user=Depends(require_roles("admin", "security"))):
    return AiPipelineService.get().status()


@router.post("/pipeline/start")
def pipeline_start(_user=Depends(require_roles("admin"))):
    return AiPipelineService.get().start_all()


@router.post("/pipeline/stop")
def pipeline_stop(_user=Depends(require_roles("admin"))):
    return AiPipelineService.get().stop_all()


@router.get("/{camera_id}/status")
def camera_status(
    camera_id: UUID,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    cam = CameraService(db).get(camera_id)
    if not cam:
        raise HTTPException(404, "Not found")
    return {"id": str(cam.id), "status": cam.status, "last_seen_at": cam.last_seen_at}
