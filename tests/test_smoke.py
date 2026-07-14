"""Smoke tests for platform components."""

import os
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND))

# Use SQLite for tests
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_campus.db")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/1")


@pytest.fixture
def db_session():
    from app.bootstrap import init_db
    from app.core.database import SessionLocal

    init_db()
    db = SessionLocal()
    yield db
    db.close()


def test_health_endpoint():
    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert "status" in res.json()


def test_login_admin(db_session):
    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)
    res = client.post("/api/v1/auth/login", json={"username": "admin", "password": "admin123"})
    assert res.status_code == 200
    assert "access_token" in res.json()


def test_yolo_engine_load():
    from app.ai import yolo_engine

    model = yolo_engine.get_yolo_model()
    assert model is not None


def test_point_in_polygon():
    from app.services.detection_service import point_in_polygon

    square = [[0, 0], [1, 0], [1, 1], [0, 1]]
    assert point_in_polygon((0.5, 0.5), square)
    assert not point_in_polygon((1.5, 0.5), square)
