from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend.operations.daily_checks import (
    get_online_user_names,
)
from backend.schema.output import ResponseModel, Users
from backend.schema._input import CreateUser, UpdateUser
from backend.db.engine import get_db
from backend.db import crud
from backend.auth.auth import get_current_user
from backend.node.task import (
    delete_user_on_all_nodes,
    sync_user_status_in_background,
)

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/", response_model=ResponseModel)
async def get_all_users(
    db: Session = Depends(get_db), user: dict = Depends(get_current_user)
):
    if user["type"] == "main_admin":
        all_users = crud.get_all_users(db)
        users_list = [Users.from_orm(user) for user in all_users]
        online_users = get_online_user_names()
        for user in users_list:
            user.is_online = user.name in online_users
        return ResponseModel(
            success=True,
            msg="Users retrieved successfully",
            data=users_list,
        )

    elif user["type"] == "admin":
        admin_users = crud.get_users_by_admin(db, admin_username=user["username"])
        users_list = [Users.from_orm(u) for u in admin_users]
        online_users = get_online_user_names()
        for user in users_list:
            user.is_online = user.name in online_users
        return ResponseModel(
            success=True,
            msg="Users retrieved successfully",
            data=users_list,
        )

    return ResponseModel(
        success=False,
        msg="Unauthorized access",
    )


@router.get("/{uuid}", response_model=ResponseModel)
async def reset_user_usage(
    uuid: str,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    owner = user["username"] if user["type"] == "admin" else None
    reset = crud.reset_user_usage(db, uuid, owner)
    if not reset:
        raise HTTPException(status_code=404, detail="User not found")
    return ResponseModel(success=True, msg="User usage reset successfully", data=None)


@router.post("/", response_model=ResponseModel)
async def create_user(
    request: CreateUser,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    check_user = crud.get_user_by_name(db, request.name)
    if check_user is not None:
        return ResponseModel(
            success=False, msg="User with this name already exists", data=None
        )

    if user["type"] == "admin":
        crud.create_user(db, request, user["username"])
        return ResponseModel(success=True, msg="User created successfully", data=None)

    crud.create_user(db, request, "owner")
    return ResponseModel(
        success=True, msg="User created successfully", data=request.name
    )


@router.put("/{uuid}", response_model=ResponseModel)
async def update_user(
    uuid: str,
    request: UpdateUser,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    owner = user["username"] if user["type"] == "admin" else None
    result = crud.update_user(db, uuid, request, owner)
    if result:
        target_user = crud.get_user_by_uuid(db, uuid)
        used = target_user.used or 0
        if target_user.expiry_date >= datetime.today().date() and (
            target_user.total is None or target_user.total > used
        ):
            status = True
        else:
            status = False
        background_tasks.add_task(
            sync_user_status_in_background, uuid, target_user.name, status
        )
    return ResponseModel(success=True, msg="User updated successfully", data=result)


@router.put("/{uuid}/status", response_model=ResponseModel)
async def change_user_status(
    uuid: str,
    request: UpdateUser,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    target_user = crud.get_owned_user(
        db, uuid, user["username"] if user["type"] == "admin" else None
    )
    if target_user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if not crud.change_user_status(db, uuid, request.status):
        raise HTTPException(status_code=500, detail="Could not update user status")
    background_tasks.add_task(
        sync_user_status_in_background, uuid, target_user.name, request.status
    )
    return ResponseModel(success=True, msg="Changed user status successfully")


@router.delete("/{uuid}", response_model=ResponseModel)
async def delete_user(
    uuid: str, db: Session = Depends(get_db), user: dict = Depends(get_current_user)
):
    user = crud.get_owned_user(
        db, uuid, user["username"] if user["type"] == "admin" else None
    )
    if user is None:
        return ResponseModel(success=False, msg="User not found", data=None)

    if await delete_user_on_all_nodes(user.name, db):
        crud.delete_user(db, user.name)
        return ResponseModel(success=True, msg="User deleted successfully")
    return ResponseModel(success=False, msg="Failed to delete user on all nodes")
