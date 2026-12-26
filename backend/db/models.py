from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import BigInteger, DateTime, JSON
from .engine import Base
from datetime import date, datetime


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    uuid: Mapped[str] = mapped_column(unique=True, nullable=True)
    name: Mapped[str] = mapped_column(unique=True)
    total: Mapped[int] = mapped_column(BigInteger, nullable=True)
    traffic_quota_committed_bytes: Mapped[int] = mapped_column(
        BigInteger, nullable=False, default=0
    )
    used: Mapped[int] = mapped_column(BigInteger, nullable=True)
    last_node_usage: Mapped[int] = mapped_column(BigInteger, default=0)
    expiry_date: Mapped[date]
    is_active: Mapped[bool] = mapped_column(default=True)
    owner: Mapped[str] = mapped_column(nullable=False)


class Admin(Base):
    __tablename__ = "admins"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    username: Mapped[str] = mapped_column(unique=True)
    password: Mapped[str] = mapped_column()
    max_users: Mapped[int | None] = mapped_column(nullable=True, default=None)
    max_traffic_bytes: Mapped[int | None] = mapped_column(
        BigInteger, nullable=True, default=None
    )
    traffic_allocated_bytes: Mapped[int] = mapped_column(
        BigInteger, nullable=False, default=0
    )


class Node(Base):
    __tablename__ = "nodes"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column()
    address: Mapped[str] = mapped_column()
    tunnel_address: Mapped[str] = mapped_column(nullable=True)
    protocol: Mapped[str] = mapped_column()
    ovpn_port: Mapped[int] = mapped_column()
    port: Mapped[int] = mapped_column()
    key: Mapped[str] = mapped_column(nullable=False)
    status: Mapped[bool] = mapped_column(default=True)
    last_seen_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    health_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class Settings(Base):
    __tablename__ = "settings"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    tunnel_address: Mapped[str] = mapped_column(nullable=True)
    port: Mapped[int] = mapped_column(default=1194, nullable=False)
    protocol: Mapped[str] = mapped_column(default="tcp", nullable=False)
