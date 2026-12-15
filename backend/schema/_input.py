from pydantic import BaseModel, Field
from datetime import date
from typing import Optional


class CreateUser(BaseModel):
    name: str = Field(min_length=3, max_length=10)
    total: Optional[int] = Field(default=None, ge=0, le=9_223_372_036_854_775_807)
    used: Optional[float] = None
    expiry_date: date


class UpdateUser(BaseModel):
    name: str
    total: Optional[int] = Field(default=None, ge=0, le=9_223_372_036_854_775_807)
    used: Optional[float] = None
    expiry_date: Optional[date]
    status: bool = True


class NodeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=10)
    address: str = Field(min_length=1)
    tunnel_address: Optional[str] = None
    protocol: str = Field(default="tcp")
    ovpn_port: int = Field(default=1194, ge=1, le=65535)
    port: int = Field(gt=0, le=65535)
    key: str = Field(min_length=10, max_length=40)
    status: bool = Field(default=True)
    set_new_setting: bool = Field(default=False)


class AdminCreate(BaseModel):
    username: str = Field(min_length=3, max_length=10)
    password: Optional[str] = Field(default=None, min_length=6, max_length=20)
    max_users: Optional[int] = Field(default=None, ge=0, le=2_147_483_647)
    max_traffic_bytes: Optional[int] = Field(
        default=None, ge=0, le=9_223_372_036_854_775_807
    )
