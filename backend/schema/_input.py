from pydantic import BaseModel, Field, SecretStr, field_validator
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


class NodeSetupInspect(BaseModel):
    host: str = Field(min_length=1, max_length=253)
    ssh_port: int = Field(default=22, ge=1, le=65535)


class NodeSetupStart(NodeSetupInspect):
    username: str = Field(min_length=1, max_length=64)
    password: SecretStr
    expected_fingerprint: str = Field(min_length=50, max_length=55)
    node_api_port: int = Field(default=9090, ge=1, le=65535)


class NodeSetupFinish(BaseModel):
    name: str = Field(min_length=1, max_length=10)
    protocol: str = Field(pattern="^(tcp|udp)$")
    ovpn_port: int = Field(ge=1, le=65535)
    tunnel_address: Optional[str] = Field(default=None, max_length=253)


class AdminCreate(BaseModel):
    username: str = Field(min_length=3, max_length=10)
    password: Optional[str] = Field(default=None, min_length=6, max_length=20)
    max_users: Optional[int] = Field(default=None, ge=0, le=2_147_483_647)
    max_traffic_bytes: Optional[int] = Field(
        default=None, ge=0, le=9_223_372_036_854_775_807
    )


class PanelEnvironmentUpdate(BaseModel):
    ADMIN_USERNAME: Optional[str] = Field(default=None, min_length=3, max_length=64)
    ADMIN_PASSWORD: Optional[str] = Field(default=None, min_length=5, max_length=128)
    HOST: Optional[str] = Field(default=None, min_length=1, max_length=255)
    URLPATH: Optional[str] = Field(default=None, min_length=1, max_length=128)
    PORT: Optional[int] = Field(default=None, ge=1, le=65535)
    SSL_KEYFILE: Optional[str] = Field(default=None, max_length=1024)
    SSL_CERTFILE: Optional[str] = Field(default=None, max_length=1024)
    DOC: Optional[bool] = None
    SUBSCRIPTION_URL_PREFIX: Optional[str] = Field(default=None, max_length=2048)
    SUBSCRIPTION_PATH: Optional[str] = Field(default=None, min_length=1, max_length=128)

    @field_validator("URLPATH", "SUBSCRIPTION_PATH")
    @classmethod
    def validate_path_segments(cls, value: Optional[str]) -> Optional[str]:
        if value is not None:
            value = value.strip().strip("/")
            if not value or any(part in {".", ".."} for part in value.split("/")):
                raise ValueError("Path must contain valid URL segments")
        return value
