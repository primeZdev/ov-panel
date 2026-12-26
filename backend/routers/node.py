from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from backend.auth.auth import get_current_user
from backend.db import crud
from backend.db.engine import get_db
from backend.schema.output import ResponseModel
from backend.schema._input import (
    NodeCreate,
    NodeSetupFinish,
    NodeSetupInspect,
    NodeSetupStart,
)
from backend.node.task import (
    add_node_handler,
    update_node_handler,
    delete_node_handler,
    download_ovpn_client_from_node,
    list_nodes_handler,
    get_node_status_handler,
    get_node_logs_handler,
)
from backend.node.setup import (
    get_setup_job,
    get_setup_job_for_finish,
    inspect_ssh_host,
    mark_setup_job_complete,
    start_install_job,
)
from backend.node.requests import NodeRequests

router = APIRouter(prefix="/nodes", tags=["Nodes"])


def require_main_admin(user: dict) -> None:
    if user["type"] != "main_admin":
        raise HTTPException(status_code=403, detail="Main administrator required")


@router.post("/setup/inspect", response_model=ResponseModel)
async def inspect_setup_host(
    request: NodeSetupInspect,
    user: dict = Depends(get_current_user),
):
    require_main_admin(user)
    try:
        fingerprint = await run_in_threadpool(
            inspect_ssh_host, request.host, request.ssh_port
        )
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail="Could not read the SSH host key. Check the address and port.",
        ) from exc
    return ResponseModel(
        success=True,
        msg="SSH host fingerprint retrieved",
        data={"fingerprint": fingerprint},
    )


@router.post("/setup", response_model=ResponseModel)
async def begin_node_setup(
    request: NodeSetupStart,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    require_main_admin(user)
    if crud.get_node_by_address(db, request.host.strip()):
        raise HTTPException(
            status_code=400, detail="This node address is already registered"
        )
    try:
        job_id = start_install_job(
            owner=user["username"],
            host=request.host,
            ssh_port=request.ssh_port,
            username=request.username,
            password=request.password.get_secret_value(),
            expected_fingerprint=request.expected_fingerprint,
            node_api_port=request.node_api_port,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return ResponseModel(
        success=True,
        msg="Node installation started",
        data={"job_id": job_id},
    )


@router.get("/setup/{job_id}", response_model=ResponseModel)
async def get_node_setup_status(
    job_id: str,
    user: dict = Depends(get_current_user),
):
    require_main_admin(user)
    job = get_setup_job(job_id, user["username"])
    if not job:
        raise HTTPException(status_code=404, detail="Setup job not found")
    return ResponseModel(success=True, msg="Setup status retrieved", data=job)


@router.post("/setup/{job_id}/finish", response_model=ResponseModel)
async def finish_node_setup(
    job_id: str,
    request: NodeSetupFinish,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    require_main_admin(user)
    credentials = get_setup_job_for_finish(job_id, user["username"])
    if not credentials:
        raise HTTPException(status_code=409, detail="Node installation is not ready")
    if crud.get_node_by_name(db, request.name):
        raise HTTPException(
            status_code=400, detail="A node with this name already exists"
        )
    if crud.get_node_by_address(db, credentials["host"]):
        raise HTTPException(
            status_code=400, detail="This node address is already registered"
        )

    node_request = NodeRequests(
        address=credentials["host"],
        port=credentials["node_api_port"],
        api_key=credentials["node_api_key"],
        tunnel_address=request.tunnel_address or "",
        protocol=request.protocol,
        ovpn_port=request.ovpn_port,
        set_new_setting=True,
    )
    if not await run_in_threadpool(node_request.apply_settings):
        raise HTTPException(
            status_code=502,
            detail=f"Could not apply VPN settings on OV-Node: {node_request.last_error}",
        )
    if not await run_in_threadpool(node_request.check_node):
        raise HTTPException(
            status_code=502,
            detail=f"VPN settings were applied, but the OV-Node status check failed: {node_request.last_error}",
        )

    node = NodeCreate(
        name=request.name,
        address=credentials["host"],
        tunnel_address=request.tunnel_address,
        protocol=request.protocol,
        ovpn_port=request.ovpn_port,
        port=credentials["node_api_port"],
        key=credentials["node_api_key"],
        status=True,
        set_new_setting=True,
    )
    crud.create_node(db, node)
    mark_setup_job_complete(job_id)
    return ResponseModel(success=True, msg="Node installed and added successfully")


@router.post("/", response_model=ResponseModel)
async def add_node(
    request: NodeCreate,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    new_node = await add_node_handler(request, db)
    return ResponseModel(
        success=new_node,
        msg="Node added successfully" if new_node else "Failed to add node",
    )


@router.put("/{node_id}", response_model=ResponseModel)
async def update_node(
    node_id: int,
    request: NodeCreate,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    result = await update_node_handler(node_id, request, db)
    return ResponseModel(
        success=result,
        msg="Node updated successfully" if result else "Failed to update node",
    )


@router.get("/{node_id}/status/", response_model=ResponseModel)
async def get_node_status(
    node_id: int,
    check: bool = False,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    node_status = await get_node_status_handler(node_id, db, check=check)
    return ResponseModel(
        success=True,
        msg="Node status retrieved successfully",
        data=node_status,
    )


@router.get("/", response_model=ResponseModel)
async def list_nodes(
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    nodes = await list_nodes_handler(db)
    return ResponseModel(
        success=True,
        msg="Nodes retrieved successfully",
        data=nodes,
    )


@router.get(
    "/ovpn/{uuid}/{node_id}",
    description="Download OVPN client configuration from a node",
)
async def download_ovpn_client(
    node_id: int,
    uuid: str,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    response = await download_ovpn_client_from_node(db=db, uuid=uuid, node_id=node_id)
    if response:
        return response
    else:
        return ResponseModel(success=False, msg="OVPN file not found", data=None)


@router.delete("/{node_id}", response_model=ResponseModel)
async def delete_node(
    node_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    result = await delete_node_handler(node_id, db)
    return ResponseModel(
        success=result,
        msg="Node deleted successfully" if result else "Failed to delete node",
    )


@router.get("/{node_id}/logs/", response_model=ResponseModel)
async def get_node_logs(
    node_id: int,
    lines: int = 100,
    follow: bool = False,
    level: str = "",
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    if user["type"] != "main_admin":
        return ResponseModel(success=False, msg="Unauthorized access", data=None)

    logs = await get_node_logs_handler(node_id, db, lines, follow, level)
    return ResponseModel(
        success=True,
        msg="Node logs retrieved successfully",
        data=logs,
    )
