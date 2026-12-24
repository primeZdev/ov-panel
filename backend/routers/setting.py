from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    Request,
    UploadFile,
    File,
    HTTPException,
)
from fastapi.responses import FileResponse
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session
import httpx
import shutil
import subprocess
import sqlite3
import logging
import sys
import re
from pathlib import Path
from datetime import datetime
from dotenv import dotenv_values, set_key

from backend.db.engine import get_db
from backend.auth.auth import get_current_user
from backend.operations.server_info import get_server_info
from backend.schema.output import Settings, ServerInfo, ResponseModel, VersionCheck
from backend.schema._input import PanelEnvironmentUpdate
from backend.config import config
from backend.version import __version__

router = APIRouter(prefix="/server", tags=["Panel Settings"])
logger = logging.getLogger(__name__)
PROJECT_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = PROJECT_ROOT / ".env"

EDITABLE_ENV_KEYS = {
    "ADMIN_USERNAME",
    "ADMIN_PASSWORD",
    "HOST",
    "URLPATH",
    "PORT",
    "SSL_KEYFILE",
    "SSL_CERTFILE",
    "DOC",
    "SUBSCRIPTION_URL_PREFIX",
    "SUBSCRIPTION_PATH",
}


def get_env_settings() -> dict:
    values = dotenv_values(ENV_FILE)
    return {
        "ADMIN_USERNAME": values.get("ADMIN_USERNAME") or "",
        "ADMIN_PASSWORD_is_set": bool(values.get("ADMIN_PASSWORD")),
        "HOST": values.get("HOST") or "0.0.0.0",
        "URLPATH": values.get("URLPATH") or "dashboard",
        "PORT": values.get("PORT") or "9000",
        "SSL_KEYFILE": values.get("SSL_KEYFILE") or "",
        "SSL_CERTFILE": values.get("SSL_CERTFILE") or "",
        "DOC": (values.get("DOC") or "false").lower() in {"true", "1", "yes", "on"},
        "SUBSCRIPTION_URL_PREFIX": values.get("SUBSCRIPTION_URL_PREFIX") or "",
        "SUBSCRIPTION_PATH": values.get("SUBSCRIPTION_PATH") or "sub",
    }


def update_env_value(key: str, value: str | None) -> None:
    """Update active or commented .env entries without leaving stale duplicates."""
    content = ENV_FILE.read_text(encoding="utf-8")
    lines = content.splitlines(keepends=True)
    assignment = re.compile(rf"^\s*#?\s*{re.escape(key)}\s*=")
    matching_indexes = [
        index for index, line in enumerate(lines) if assignment.match(line)
    ]

    if value is None or value == "":
        if matching_indexes:
            ENV_FILE.write_text(
                "".join(
                    line
                    for index, line in enumerate(lines)
                    if index not in matching_indexes
                ),
                encoding="utf-8",
            )
        return

    if matching_indexes:
        index = matching_indexes[0]
        line_ending = "\r\n" if lines[index].endswith("\r\n") else "\n"
        indentation = lines[index][: len(lines[index]) - len(lines[index].lstrip())]
        lines[index] = f"{indentation}{key}=''" + line_ending
        lines = [
            line
            for current_index, line in enumerate(lines)
            if current_index == index or current_index not in matching_indexes
        ]
        ENV_FILE.write_text("".join(lines), encoding="utf-8")

    set_key(str(ENV_FILE), key, str(value), quote_mode="always")


def restart_panel_service() -> bool:
    try:
        subprocess.run(
            ["systemctl", "restart", "ov-panel"],
            check=True,
            timeout=30,
            capture_output=True,
            text=True,
        )
        return True
    except Exception:
        logger.exception("Failed to restart ov-panel after settings update")
        return False


def require_main_admin(user: dict) -> None:
    if user.get("type") != "main_admin":
        raise HTTPException(status_code=403, detail="Main admin access required")


@router.get("/env-settings", response_model=ResponseModel)
async def read_environment_settings(user: dict = Depends(get_current_user)):
    require_main_admin(user)
    if not ENV_FILE.is_file():
        raise HTTPException(status_code=404, detail="Panel .env file not found")
    return ResponseModel(
        success=True,
        msg="Environment settings retrieved successfully",
        data=get_env_settings(),
    )


@router.put("/env-settings", response_model=ResponseModel)
async def update_environment_settings(
    updates: PanelEnvironmentUpdate,
    background_tasks: BackgroundTasks,
    user: dict = Depends(get_current_user),
):
    require_main_admin(user)
    if not ENV_FILE.is_file():
        raise HTTPException(status_code=404, detail="Panel .env file not found")

    values = updates.model_dump(exclude_unset=True)
    values = {
        key: value
        for key, value in values.items()
        if key in EDITABLE_ENV_KEYS and not (key == "ADMIN_PASSWORD" and value == "")
    }
    if not values:
        raise HTTPException(status_code=400, detail="No settings were provided")

    original_env = ENV_FILE.read_bytes()
    current_env = dotenv_values(ENV_FILE)
    if "URLPATH" in values:
        url_path_changed = any(
            current_env.get(key) != values["URLPATH"]
            for key in ("URLPATH", "VITE_URLPATH")
        )
        values["VITE_URLPATH"] = values["URLPATH"]
    else:
        url_path_changed = False
    try:
        for key, value in values.items():
            if key in {
                "SSL_KEYFILE",
                "SSL_CERTFILE",
                "SUBSCRIPTION_URL_PREFIX",
            } and value in {
                None,
                "",
            }:
                update_env_value(key, None)
            else:
                update_env_value(key, "" if value is None else str(value))

        if url_path_changed:
            frontend_dir = PROJECT_ROOT / "frontend"
            await run_in_threadpool(
                subprocess.run,
                ["npm", "run", "build"],
                cwd=frontend_dir,
                check=True,
                timeout=180,
                capture_output=True,
                text=True,
            )
    except Exception as exc:
        ENV_FILE.write_bytes(original_env)
        logger.exception("Failed to update panel environment settings")
        raise HTTPException(
            status_code=500,
            detail="Settings could not be applied. The .env file was restored.",
        ) from exc

    restart_supported = sys.platform == "linux"
    if restart_supported:
        background_tasks.add_task(restart_panel_service)
    return ResponseModel(
        success=True,
        msg=(
            "Settings saved. Panel restart has been requested."
            if restart_supported
            else "Settings saved. Restart the panel process manually to apply them."
        ),
        data={"restart_requested": restart_supported, "updated": list(values.keys())},
    )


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


def _create_backup_file() -> dict:
    ensure_backup_dir()
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_filename = f"ov-panel_backup_{timestamp}.db"
    backup_path = BACKUP_DIR / backup_filename
    shutil.copy2(DB_PATH, backup_path)
    return {
        "filename": backup_filename,
        "path": str(backup_path),
        "size": backup_path.stat().st_size,
        "created_at": timestamp,
    }


def _restore_backup_file(uploaded_file) -> None:
    ensure_backup_dir()
    temp_path = (
        BACKUP_DIR / f"temp_restore_{datetime.now().strftime('%Y%m%d_%H%M%S')}.db"
    )
    try:
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(uploaded_file, buffer)

        connection = sqlite3.connect(temp_path)
        try:
            connection.execute("SELECT name FROM sqlite_master WHERE type='table';")
        finally:
            connection.close()

        if DB_PATH.exists():
            current_backup = BACKUP_DIR / (
                f"ov-panel_pre_restore_{datetime.now().strftime('%Y%m%d_%H%M%S')}.db"
            )
            shutil.copy2(DB_PATH, current_backup)

        shutil.copy2(temp_path, DB_PATH)
    finally:
        temp_path.unlink(missing_ok=True)


@router.get(
    "/backup",
    response_model=ResponseModel,
    description="Create a database backup",
)
async def create_backup(user: dict = Depends(get_current_user)):
    require_main_admin(user)

    if not DB_PATH.exists():
        return ResponseModel(success=False, msg="Database file not found", data=None)

    try:
        backup_data = await run_in_threadpool(_create_backup_file)
        return ResponseModel(
            success=True,
            msg="Backup created successfully",
            data=backup_data,
        )
    except Exception as e:
        return ResponseModel(success=False, msg=f"Backup failed: {str(e)}", data=None)


@router.get(
    "/backups",
    response_model=ResponseModel,
    description="List available backups",
)
async def list_backups(user: dict = Depends(get_current_user)):
    require_main_admin(user)

    ensure_backup_dir()

    backups = []
    for file in BACKUP_DIR.glob("ov-panel_backup_*.db"):
        stat = file.stat()
        backups.append(
            {
                "filename": file.name,
                "size": stat.st_size,
                "created_at": datetime.fromtimestamp(stat.st_mtime).strftime(
                    "%Y%m%d_%H%M%S"
                ),
            }
        )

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
    require_main_admin(user)

    ensure_backup_dir()
    backup_path = BACKUP_DIR / filename

    if (
        not backup_path.exists()
        or not backup_path.name.startswith("ov-panel_backup_")
        or not backup_path.name.endswith(".db")
    ):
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
    require_main_admin(user)

    ensure_backup_dir()
    backup_path = BACKUP_DIR / filename

    if (
        not backup_path.exists()
        or not backup_path.name.startswith("ov-panel_backup_")
        or not backup_path.name.endswith(".db")
    ):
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
    require_main_admin(user)

    if not file.filename.endswith(".db"):
        return ResponseModel(
            success=False, msg="Invalid file format. Must be .db file", data=None
        )

    try:
        await run_in_threadpool(_restore_backup_file, file.file)
        return ResponseModel(
            success=True,
            msg="Database restored successfully. Please restart the panel.",
            data=None,
        )
    except Exception as e:
        if isinstance(e, sqlite3.DatabaseError):
            return ResponseModel(
                success=False, msg="Invalid SQLite database file", data=None
            )
        return ResponseModel(success=False, msg=f"Restore failed: {str(e)}", data=None)
