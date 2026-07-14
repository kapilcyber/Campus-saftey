"""Database bootstrap, seed users, sync config from YAML."""

from __future__ import annotations

import yaml
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.schema_sync import sync_schema
from app.core.security import hash_password
from app.models import RetentionPolicy, Room, UserRole, Zone
from app.services.camera_service import CameraService

DEFAULT_RETENTION = [
    ("attendance", 365, "delete"),
    ("visitors", 180, "delete"),
    ("face_embeddings", 365, "delete"),
    ("camera_snapshots", 30, "delete"),
    ("alerts", 90, "archive"),
    ("incidents", 365, "archive"),
]


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    sync_schema(engine)
    db = SessionLocal()
    try:
        _seed_users(db)
        _sync_zones(db)
        _seed_retention(db)
        _seed_demo_rooms(db)
        CameraService(db).sync_from_yaml()
    finally:
        db.close()


def _seed_users(db: Session) -> None:
    defaults = [
        ("admin", "admin123", "admin", "admin@campus.edu"),
        ("security", "security123", "security", "security@campus.edu"),
        ("faculty", "faculty123", "faculty", "faculty@campus.edu"),
    ]
    for username, password, role, email in defaults:
        existing = db.query(UserRole).filter(UserRole.username == username).first()
        if existing:
            existing.password_hash = hash_password(password)
            existing.role = role
            existing.email = email
            continue
        db.add(
            UserRole(
                username=username,
                password_hash=hash_password(password),
                role=role,
                email=email,
            )
        )
    db.commit()


def _seed_demo_rooms(db: Session) -> None:
    if db.query(Room).count() > 0:
        return
    from app.services.room_layout_service import layout_for_category

    demos = [
        ("Auditorium A", "auditorium", "Main Block", "1", 120),
        ("Seminar Hall B", "seminar_hall", "Science Block", "2", 60),
        ("Computer Lab 1", "computer_lab", "IT Block", "3", 40),
        ("Meeting Room 201", "meeting_room", "Admin Block", "2", 12),
    ]
    for name, category, building, floor, capacity in demos:
        room = Room(
            name=name,
            category=category,
            building=building,
            floor=floor,
            capacity=capacity,
            status="available",
            layout_config=layout_for_category(category, capacity),
        )
        db.add(room)
    db.commit()


def _seed_retention(db: Session) -> None:
    for resource_type, days, action in DEFAULT_RETENTION:
        existing = db.query(RetentionPolicy).filter(RetentionPolicy.resource_type == resource_type).first()
        if not existing:
            db.add(RetentionPolicy(resource_type=resource_type, retention_days=days, action=action))
    db.commit()


def _sync_zones(db: Session) -> None:
    settings = get_settings()
    path = settings.config_dir / "zones.yaml"
    if not path.exists():
        return
    with open(path) as f:
        data = yaml.safe_load(f) or {}
    for item in data.get("zones", []):
        existing = db.query(Zone).filter(Zone.external_id == item["id"]).first()
        if existing:
            existing.name = item["name"]
            existing.zone_type = item.get("zone_type")
            existing.polygon_coords = item.get("polygon_coords")
            existing.max_occupancy = item.get("max_occupancy", 50)
            existing.is_restricted = item.get("is_restricted", False)
            existing.allowed_roles = item.get("allowed_roles", [])
        else:
            db.add(
                Zone(
                    external_id=item["id"],
                    name=item["name"],
                    zone_type=item.get("zone_type"),
                    polygon_coords=item.get("polygon_coords"),
                    max_occupancy=item.get("max_occupancy", 50),
                    is_restricted=item.get("is_restricted", False),
                    allowed_roles=item.get("allowed_roles", []),
                )
            )
    db.commit()
