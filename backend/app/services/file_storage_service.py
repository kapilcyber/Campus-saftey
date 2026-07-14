"""Local file storage for uploads."""

from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import UploadFile

from app.core.config import PROJECT_ROOT

UPLOAD_ROOT = PROJECT_ROOT / "backend" / "uploads"


class FileStorageService:
    def __init__(self, base: Path | None = None) -> None:
        self.base = base or UPLOAD_ROOT

    def save_upload(self, category: str, file: UploadFile | bytes, filename: str | None = None) -> str:
        folder = self.base / category
        folder.mkdir(parents=True, exist_ok=True)
        ext = ""
        if filename and "." in filename:
            ext = filename.rsplit(".", 1)[-1]
        elif file and hasattr(file, "filename") and file.filename and "." in file.filename:
            ext = file.filename.rsplit(".", 1)[-1]
        name = f"{uuid.uuid4().hex}.{ext or 'jpg'}"
        path = folder / name
        if isinstance(file, bytes):
            path.write_bytes(file)
        elif hasattr(file, "read"):
            path.write_bytes(file.read() if callable(file.read) else file)
        else:
            path.write_bytes(file.file.read())
        return f"/api/v1/files/{category}/{name}"

    def resolve_path(self, category: str, name: str) -> Path:
        return self.base / category / name
