from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "postgresql://campus:campus@localhost:5432/campus_safety"
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str = "dev-secret-change-in-production"
    access_token_expire_minutes: int = 480
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    yolo_model_path: str = "models/yolov8n.pt"
    fire_model_path: str = "models/yolov8n-fire-smoke.pt"
    deepface_model: str = "Facenet"
    deepface_detector: str = "opencv"
    device: str = "cpu"
    frame_skip: int = 3
    face_fps: int = 1
    max_cameras: int = 4

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def yolo_model_abs(self) -> Path:
        p = Path(self.yolo_model_path)
        return p if p.is_absolute() else PROJECT_ROOT / p

    @property
    def fire_model_abs(self) -> Path:
        p = Path(self.fire_model_path)
        return p if p.is_absolute() else PROJECT_ROOT / p

    @property
    def config_dir(self) -> Path:
        return PROJECT_ROOT / "config"


@lru_cache
def get_settings() -> Settings:
    return Settings()
