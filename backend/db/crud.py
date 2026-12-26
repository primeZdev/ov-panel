from sqlalchemy.orm import Session
from sqlalchemy import text
from fastapi import HTTPException
from datetime import datetime, timezone
from uuid import uuid4

from backend.auth.hash import hash_password
from backend.logger import logger
from backend.schema._input import AdminCreate, CreateUser, UpdateUser, NodeCreate
from .models import User, Admin, Node, Settings


def get_all_users(db: Session):
    users = db.query(User).all()
    return users


def get_users_by_admin(db: Session, admin_username: str):
    users = db.query(User).filter(User.owner == admin_username).all()
    return users


def get_admin_by_username(db: Session, username: str):
    admin = db.query(Admin).filter(Admin.username == username).first()
    return admin


def create_admin(db: Session, admin: AdminCreate):
    if not admin.password:
        raise HTTPException(status_code=400, detail="Password is required.")
    hashed_password = hash_password(admin.password)
    new_admin = Admin(
        username=admin.username,
        password=hashed_password,
        max_users=admin.max_users,
        max_traffic_bytes=admin.max_traffic_bytes,
    )
    db.add(new_admin)
    db.commit()
    db.refresh(new_admin)
    return new_admin


def update_admin(db: Session, existing_admin: Admin, admin: AdminCreate):
    _begin_quota_transaction(db)
    current_users = db.query(User).filter(User.owner == existing_admin.username).count()
    has_unmetered_users = (
        db.query(User)
        .filter(User.owner == existing_admin.username, User.total.is_(None))
        .first()
        is not None
    )
    if admin.max_users is not None and current_users > admin.max_users:
        raise HTTPException(
            status_code=400,
            detail=f"This admin already owns {current_users} users; the user limit cannot be lower.",
        )
    if (
        admin.max_traffic_bytes is not None
        and existing_admin.traffic_allocated_bytes > admin.max_traffic_bytes
    ):
        raise HTTPException(
            status_code=400,
            detail="The traffic limit cannot be lower than this admin's already committed traffic quota.",
        )
    if admin.max_traffic_bytes is not None and has_unmetered_users:
        raise HTTPException(
            status_code=400,
            detail="Assign traffic limits to this admin's existing unmetered users before setting an admin traffic limit.",
        )

    if admin.password:
        existing_admin.password = hash_password(admin.password)
    existing_admin.max_users = admin.max_users
    existing_admin.max_traffic_bytes = admin.max_traffic_bytes

    db.commit()
    db.refresh(existing_admin)
    return existing_admin


def get_user_by_name(db: Session, name: str):
    user = db.query(User).filter(User.name == name).first()
    if user:
        return user
    return None


def get_user_by_uuid(db: Session, uuid: str):
    user = db.query(User).filter(User.uuid == uuid).first()
    if user:
        return user
    return None


def _begin_quota_transaction(db: Session) -> None:
    # SQLite's deferred transactions allow concurrent requests to pass a
    # read-then-write quota check, so acquire the write lock before reading.
    # Routes may already have performed read-only preflight queries; release
    # that read transaction first so SQLite can start IMMEDIATE mode.
    if db.in_transaction():
        db.rollback()
    db.execute(text("BEGIN IMMEDIATE"))


def _check_admin_user_quota(
    db: Session, admin: Admin, user_delta: int, traffic_delta: int
) -> None:
    user_count = db.query(User).filter(User.owner == admin.username).count()
    if admin.max_users is not None and user_count + user_delta > admin.max_users:
        raise HTTPException(
            status_code=400,
            detail=f"User limit reached ({user_count}/{admin.max_users}).",
        )
    if (
        admin.max_traffic_bytes is not None
        and admin.traffic_allocated_bytes + traffic_delta > admin.max_traffic_bytes
    ):
        raise HTTPException(
            status_code=400,
            detail="Admin traffic allocation limit would be exceeded.",
        )


def get_owned_user(db: Session, uuid: str, owner: str | None = None):
    query = db.query(User).filter(User.uuid == uuid)
    if owner is not None:
        query = query.filter(User.owner == owner)
    return query.first()


def create_user(db: Session, request: CreateUser, owner: str):
    if owner != "owner":
        _begin_quota_transaction(db)
        admin = get_admin_by_username(db, owner)
        if not admin:
            raise HTTPException(
                status_code=403, detail="Admin account no longer exists."
            )
        if admin.max_traffic_bytes is not None and request.total is None:
            raise HTTPException(
                status_code=400,
                detail="A traffic limit is required.",
            )
        _check_admin_user_quota(
            db, admin, user_delta=1, traffic_delta=int(request.total or 0)
        )
        admin.traffic_allocated_bytes += int(request.total or 0)

    username = request.name.replace(" ", "_")

    if db.query(User).filter(User.name == username).first():
        raise HTTPException(
            status_code=400, detail="user with this name already exists"
        )

    new_user = User(
        name=username,
        expiry_date=request.expiry_date,
        total=request.total,
        traffic_quota_committed_bytes=int(request.total or 0),
        owner=owner,
        uuid=str(uuid4()),
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    logger.info(f"user created successfully: {request.name}")
    return new_user


def update_user(db: Session, uuid: str, request: UpdateUser, owner: str | None = None):
    if owner is not None:
        _begin_quota_transaction(db)
    user = get_owned_user(db, uuid, owner)
    if not user:
        raise HTTPException(status_code=404, detail="user not found")

    if owner is not None:
        admin = get_admin_by_username(db, owner)
        if admin and admin.max_traffic_bytes is not None and request.total is None:
            raise HTTPException(
                status_code=400,
                detail="A traffic limit is required.",
            )
        if admin:
            new_total = int(request.total or 0)
            additional_allocation = max(
                0, new_total - int(user.traffic_quota_committed_bytes or 0)
            )
            _check_admin_user_quota(
                db,
                admin,
                user_delta=0,
                traffic_delta=additional_allocation,
            )
            admin.traffic_allocated_bytes += additional_allocation
            user.traffic_quota_committed_bytes = max(
                int(user.traffic_quota_committed_bytes or 0), new_total
            )

    used = user.used or 0
    if request.expiry_date >= datetime.today().date() and (
        request.total is None or request.total > used
    ):
        user.is_active = True
    else:
        user.is_active = False
    user.expiry_date = request.expiry_date
    user.total = request.total

    db.commit()
    db.refresh(user)
    return {"detail": "User updated successfully"}


def change_user_status(db: Session, uuid: str, status: bool) -> bool:
    try:
        user = db.query(User).filter(User.uuid == uuid).first()
        user.is_active = status
        db.commit()
        db.refresh(user)
        return True
    except Exception as e:
        logger.error(f"Error when change status for user:{user.name} on db: {e}")
        return False


def reset_user_usage(db: Session, uuid: str, owner: str | None = None) -> bool:
    user = get_owned_user(db, uuid, owner)
    if not user:
        return False

    user.used = 0
    db.commit()
    return True


def get_expired_users(db: Session):
    return (
        db.query(User)
        .filter(User.expiry_date < datetime.now(), User.is_active == True)
        .all()
    )


def get_users_exceeded_traffic(db: Session):
    return db.query(User).filter(User.used > User.total, User.is_active == True).all()


def delete_user(db: Session, name: str):
    user = db.query(User).filter(User.name == name).first()
    if not user:
        raise HTTPException(status_code=404, detail="user not found on database")

    db.delete(user)
    db.commit()


# admins crud
def get_all_admins(db: Session):
    admins = db.query(Admin).all()
    return admins


def it_is_admin(db: Session, username: str):
    admin = db.query(Admin).filter(Admin.username == username).first()
    if not admin:
        return False
    return admin


def delete_admin(db: Session, admin: Admin):
    if db.query(User).filter(User.owner == admin.username).count():
        raise HTTPException(
            status_code=400,
            detail="Delete or transfer this admin's users before deleting the admin.",
        )
    db.delete(admin)
    db.commit()
    return True


# nodes crud
def get_all_nodes(db: Session):
    nodes = db.query(Node).all()
    return nodes


def get_node_by_address(db: Session, address: str):
    return db.query(Node).filter(Node.address == address).first()


def get_node_by_id(db: Session, id: int):
    return db.query(Node).filter(Node.id == id).first()


def get_node_by_name(db: Session, name: str):
    return db.query(Node).filter(Node.name == name).first()


def create_node(db: Session, request: NodeCreate):
    new_node = Node(
        name=request.name,
        address=request.address,
        tunnel_address=request.tunnel_address,
        ovpn_port=request.ovpn_port,
        protocol=request.protocol,
        port=request.port,
        key=request.key,
        status=request.status,
        last_seen_at=datetime.now(timezone.utc) if request.status else None,
    )

    db.add(new_node)
    db.commit()
    db.refresh(new_node)
    return new_node


def update_node(db: Session, node_id: int, request: NodeCreate):
    node = db.query(Node).filter(Node.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    connection_changed = (
        node.address != request.address
        or node.port != request.port
        or node.key != request.key
    )
    node.name = request.name
    node.address = request.address
    node.tunnel_address = request.tunnel_address
    node.ovpn_port = request.ovpn_port
    node.protocol = request.protocol
    node.port = request.port
    node.key = request.key
    node.status = request.status
    if connection_changed or not request.status:
        node.last_seen_at = None
        node.health_data = None
    db.commit()
    db.refresh(node)
    return node


def delete_node(db: Session, id: int):
    node = db.query(Node).filter(Node.id == id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    db.delete(node)
    db.commit()
    return {"detail": "Node deleted successfully"}


# settings crud
def get_settings(db: Session):
    settings = db.query(Settings).first()
    if not settings:
        settings = Settings(port=1194)
        settings.protocol = "tcp"
        db.add(settings)
        db.commit()
        db.refresh(settings)

    return settings


def get_enabled_nodes(db: Session):
    return db.query(Node).filter(Node.status.is_(True)).all()
