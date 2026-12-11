from fastapi import APIRouter, Depends, Request, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
import httpx
import shutil
import os
from pathlib import Path
from datetime import datetime

from backend.db.engine import get_db
from backend.db import crud
from backend.auth.auth import get_current_user
from backend.operations.server_info import get_server_info
from backend.schema.output import Settings, ServerInfo, ResponseModel, VersionCheck
from backend.config import config
from backend.version import __version__

router = APIRouter(prefix="/server", tags=["Panel Settings"])


@router.get("/settings", response_model=ResponseModel)
async def get_settings(
    request: Request,
    db: Session = Depends(get_db),
    user: str = Depends(get_current_user),
):
    settings = Settings(
        subscription_path=config.SUBSCRIPTION_PATH,
        subscription_url_prefix=(
            config.SUBSCRIPTION_URL_PREFIX + "/"
            if config.SUBSCRIPTION_URL_PREFIX is not None
            else str(request.base_url)
        ),
    )
    return ResponseModel(
        success=True,
        msg="Settings retrieved successfully",
        data=settings,
    )


@router.get(
    "/info",
    response_model=ResponseModel,
    description="Get server information (cpu, memory, ...)",
)
async def get_server_information(user: dict = Depends(get_current_user)):
    result = await get_server_info()
    return ResponseModel(
        success=True,
        msg="Server information retrieved successfully",
        data=ServerInfo.from_orm(result),
    )


@router.get(
    "/check-update",
    response_model=ResponseModel,
    description="Check for new version on GitHub",
)
async def check_update(user: dict = Depends(get_current_user)):
    latest_version = __version__
    release_url = "https://github.com/primeZdev/ov-panel/releases/latest"
    release_notes = ""
    update_available = False

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                "https://api.github.com/repos/primeZdev/ov-panel/releases/latest",
                headers={"Accept": "application/vnd.github.v3+json"},
            )
            if response.status_code == 200:
                data = response.json()
                latest_version = data.get("tag_name", "").lstrip("v")
                release_url = data.get("html_url", release_url)
                release_notes = data.get("body", "")[:500] if data.get("body") else ""

                current = tuple(map(int, __version__.split(".")))
                latest = tuple(map(int, latest_version.split(".")))
                update_available = latest > current
    except Exception:
        pass

    return ResponseModel(
        success=True,
        msg="Version check completed",
        data=VersionCheck(
            current_version=__version__,
            latest_version=latest_version,
            update_available=update_available,
            release_url=release_url,
            release_notes=release_notes,
        ),
    )


# Database path
DB_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "ov-panel.db"
BACKUP_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "backups"


def ensure_backup_dir():
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)


@router.get(
    "/backup",
    response_model=ResponseModel,
    description="Create a database backup",
)
async def create_backup(user: dict = Depends(get_current_user)):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    if not DB_PATH.exists():
        return ResponseModel(success=False, msg="Database file not found", data=None)

    ensure_backup_dir()

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_filename = f"ov-panel_backup_{timestamp}.db"
    backup_path = BACKUP_DIR / backup_filename

    try:
        shutil.copy2(DB_PATH, backup_path)
        file_size = backup_path.stat().st_size
        return ResponseModel(
            success=True,
            msg="Backup created successfully",
            data={
                "filename": backup_filename,
                "path": str(backup_path),
                "size": file_size,
                "created_at": timestamp,
            },
        )
    except Exception as e:
        return ResponseModel(success=False, msg=f"Backup failed: {str(e)}", data=None)


@router.get(
    "/backups",
    response_model=ResponseModel,
    description="List available backups",
)
async def list_backups(user: dict = Depends(get_current_user)):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    ensure_backup_dir()

    backups = []
    for file in BACKUP_DIR.glob("ov-panel_backup_*.db"):
        stat = file.stat()
        backups.append({
            "filename": file.name,
            "size": stat.st_size,
            "created_at": datetime.fromtimestamp(stat.st_mtime).strftime("%Y%m%d_%H%M%S"),
        })

    backups.sort(key=lambda x: x["created_at"], reverse=True)
    return ResponseModel(
        success=True,
        msg="Backups retrieved successfully",
        data=backups,
    )


@router.get(
    "/backup/download/{filename}",
    description="Download a backup file",
)
async def download_backup(filename: str, user: dict = Depends(get_current_user)):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    ensure_backup_dir()
    backup_path = BACKUP_DIR / filename

    if not backup_path.exists() or not backup_path.name.startswith("ov-panel_backup_") or not backup_path.name.endswith(".db"):
        raise HTTPException(status_code=404, detail="Backup not found")

    return FileResponse(
        path=backup_path,
        filename=filename,
        media_type="application/octet-stream",
    )


@router.delete(
    "/backup/{filename}",
    response_model=ResponseModel,
    description="Delete a backup file",
)
async def delete_backup(filename: str, user: dict = Depends(get_current_user)):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    ensure_backup_dir()
    backup_path = BACKUP_DIR / filename

    if not backup_path.exists() or not backup_path.name.startswith("ov-panel_backup_") or not backup_path.name.endswith(".db"):
        return ResponseModel(success=False, msg="Backup not found", data=None)

    try:
        backup_path.unlink()
        return ResponseModel(success=True, msg="Backup deleted successfully", data=None)
    except Exception as e:
        return ResponseModel(success=False, msg=f"Delete failed: {str(e)}", data=None)


@router.post(
    "/backup/restore",
    response_model=ResponseModel,
    description="Restore database from backup",
)
async def restore_backup(
    file: UploadFile = File(...),
    user: dict = Depends(get_current_user),
):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    if not file.filename.endswith(".db"):
        return ResponseModel(success=False, msg="Invalid file format. Must be .db file", data=None)

    try:
        # Create a temporary copy of the uploaded file
        temp_path = BACKUP_DIR / f"temp_restore_{datetime.now().strftime('%Y%m%d_%H%M%S')}.db"
        ensure_backup_dir()

        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # Validate it's a valid SQLite database
        import sqlite3
        try:
            conn = sqlite3.connect(temp_path)
            conn.execute("SELECT name FROM sqlite_master WHERE type='table';")
            conn.close()
        except sqlite3.DatabaseError:
            temp_path.unlink(missing_ok=True)
            return ResponseModel(success=False, msg="Invalid SQLite database file", data=None)

        # Create a backup of current database before restoring
        if DB_PATH.exists():
            current_backup = BACKUP_DIR / f"ov-panel_pre_restore_{datetime.now().strftime('%Y%m%d_%H%M%S')}.db"
            shutil.copy2(DB_PATH, current_backup)

        # Replace the current database
        shutil.copy2(temp_path, DB_PATH)

        # Clean up temp file
        temp_path.unlink(missing_ok=True)

        return ResponseModel(
            success=True,
            msg="Database restored successfully. Please restart the panel.",
            data=None,
        )
    except Exception as e:
        return ResponseModel(success=False, msg=f"Restore failed: {str(e)}", data=None)
