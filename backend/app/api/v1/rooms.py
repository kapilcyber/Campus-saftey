from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import Room, RoomCamera
from app.schemas import RoomCameraAssign, RoomCreate, RoomLayoutOut, RoomLayoutUpdate, RoomOut, RoomUpdate
from app.services.approval_service import ApprovalService
from app.services.room_layout_service import build_layout_response, ensure_layout, layout_for_category

router = APIRouter(prefix="/rooms", tags=["rooms"])


@router.get("", response_model=list[RoomOut])
def list_rooms(
    category: str | None = None,
    status: str | None = None,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security", "faculty")),
):
    q = db.query(Room).order_by(Room.name)
    if category:
        q = q.filter(Room.category == category)
    if status:
        q = q.filter(Room.status == status)
    rooms = q.all()
    for room in rooms:
        ensure_layout(room)
    db.commit()
    return rooms


@router.get("/{room_id}", response_model=RoomOut)
def get_room(
    room_id: UUID,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security", "faculty")),
):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(404, "Not found")
    ensure_layout(room)
    db.commit()
    db.refresh(room)
    return room


@router.get("/{room_id}/layout", response_model=RoomLayoutOut)
def get_room_layout(
    room_id: UUID,
    on_date: date = Query(..., alias="date"),
    start_time: str = Query("09:00"),
    end_time: str = Query("10:00"),
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security", "faculty")),
):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(404, "Not found")
    ensure_layout(room)
    db.commit()
    return build_layout_response(db, room, on_date, start_time, end_time)


@router.put("/{room_id}/layout", response_model=RoomOut)
def update_room_layout(
    room_id: UUID,
    body: RoomLayoutUpdate,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(404, "Not found")
    layout = ensure_layout(room)
    updates = body.model_dump(exclude_unset=True)
    layout.update(updates)
    if body.rows is not None or body.cols is not None:
        rows = layout.get("rows", 5)
        cols = layout.get("cols", 6)
        labels = []
        count = 0
        from app.services.room_layout_service import _row_label

        for r in range(rows):
            for c in range(1, cols + 1):
                if count >= (room.capacity or 30):
                    break
                labels.append(f"{_row_label(r)}{c}")
                count += 1
        layout["seat_labels"] = labels
    room.layout_config = layout
    db.commit()
    db.refresh(room)
    return room


@router.post("", response_model=RoomOut)
def create_room(
    body: RoomCreate,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    data = body.model_dump(exclude={"layout_type"})
    room = Room(**data)
    room.layout_config = layout_for_category(body.category, body.capacity)
    db.add(room)
    db.commit()
    db.refresh(room)
    return room


@router.put("/{room_id}", response_model=RoomOut)
def update_room(
    room_id: UUID,
    body: RoomUpdate,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(404, "Not found")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(room, k, v)
    if body.capacity is not None and not body.layout_config:
        room.layout_config = layout_for_category(room.category, body.capacity)
    db.commit()
    db.refresh(room)
    return room


@router.post("/{room_id}/cameras", response_model=RoomOut)
def assign_camera(
    room_id: UUID,
    body: RoomCameraAssign,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(404, "Room not found")
    assignment = RoomCamera(room_id=room_id, camera_id=body.camera_id, assignment_status="pending")
    db.add(assignment)
    db.flush()
    ApprovalService(db).create_request(
        entity_type="camera_assignment",
        entity_id=assignment.id,
        requested_by=user.id,
        metadata={"room_id": str(room_id), "camera_id": str(body.camera_id)},
    )
    db.commit()
    db.refresh(room)
    return room
