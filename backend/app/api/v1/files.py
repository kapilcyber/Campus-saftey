from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.services.file_storage_service import FileStorageService

router = APIRouter(prefix="/files", tags=["files"])


@router.get("/{category}/{filename}")
def get_file(category: str, filename: str):
    path = FileStorageService().resolve_path(category, filename)
    if not path.exists() or not path.is_file():
        raise HTTPException(404, "File not found")
    return FileResponse(path)
