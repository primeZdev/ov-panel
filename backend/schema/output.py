from pydantic import BaseModel, Field
from datetime import date
from typing import Any, Optional


class ResponseModel(BaseModel):
    success: bool
    msg: str
    data: Optional[Any] = None


class Users(BaseModel):
    name: str
    is_active: bool
    is_online: bool = False
    total: Optional[float] = None
    used: Optional[float] = None
    expiry_date: date
    owner: str
    uuid: str

    class Config:
        from_attributes = True


class ServerInfo(BaseModel):
    cpu: float
    memory_total: int
    memory_used: int
    memory_percent: float
    disk_total: int
    disk_used: int
    disk_percent: float
    uptime: int

    class Config:
        from_attributes = True


class Settings(BaseModel):
    subscription_url_prefix: str
    subscription_path: str


class Admins(BaseModel):
    id: int
    username: str
    users_count: int = 0
    max_users: Optional[int] = None
    max_traffic_bytes: Optional[int] = None
    traffic_allocated_bytes: int = 0

    class Config:
        from_attributes = True


class VersionCheck(BaseModel):
    current_version: str
    latest_version: str
    update_available: bool
    release_url: str
    release_notes: str
