import asyncio

from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from sqlalchemy.orm import Session

from backend.logger import logger
from backend.schema._input import NodeCreate
from .requests import NodeRequests
from backend.db import crud
from backend.db.models import Node
from backend.db.engine import sessionLocal


async def add_node_handler(request: NodeCreate, db: Session) -> bool:
    if not request.status:
        crud.create_node(db, request)
        logger.info(
            f"Node disabled and added successfully: {request.address}:{request.port}"
        )
        return True

    new_node = NodeRequests(
        request.address,
        request.port,
        request.key,
        request.tunnel_address,
        request.protocol,
        request.ovpn_port,
        request.set_new_setting,
    )
    if await run_in_threadpool(new_node.check_node):
        crud.create_node(db, request)
        logger.info(f"Node added successfully: {request.address}:{request.port}")
        return True

    logger.warning(f"Failed to add node: {request.address}:{request.port}")
    return False


async def update_node_handler(node_id: int, request: NodeCreate, db: Session) -> bool:
    """Update a node locally and synchronize every node, including disabled nodes."""
    crud.update_node(db, node_id, request)

    synchronized = NodeRequests(
        address=request.address,
        port=request.port,
        api_key=request.key,
        tunnel_address=request.tunnel_address,
        protocol=request.protocol,
        ovpn_port=request.ovpn_port,
        set_new_setting=request.set_new_setting,
    )
    synchronized = await run_in_threadpool(synchronized.check_node)

    if synchronized:
        logger.info(f"Node updated successfully: {request.address}:{request.port}")
    else:
        logger.warning(
            f"Node saved but could not synchronize: {request.address}:{request.port}"
        )
    return True


async def delete_node_handler(node_id: int, db: Session) -> bool:
    """Delete a node"""
    node = crud.get_node_by_id(db, node_id)
    if node:
        crud.delete_node(db, node.id)
        logger.info(f"Node deleted successfully: {node.name}")
        return True
    else:
        logger.warning(f"Failed to delete node: {node.name}")
        return False


async def list_nodes_handler(db: Session) -> list:
    """Retrieve all nodes"""
    nodes_list = []
    nodes = crud.get_all_nodes(db)
    for node in nodes:
        node_info = {
            "id": node.id,
            "name": node.name,
            "address": node.address,
            "tunnel-address": node.tunnel_address,
            "ovpn_port": node.ovpn_port,
            "protocol": node.protocol,
            "port": node.port,
            "status": "active" if node.status else "inactive",
        }
        nodes_list.append(node_info)
    return nodes_list


async def get_node_status_handler(node_id: int, db: Session):
    """Get the status of an enabled node."""
    node = crud.get_node_by_id(db, node_id)
    if node:
        if not node.status:
            return {
                "address": node.address,
                "port": node.port,
                "status": "inactive",
                "node_info": {},
            }

        node_requests = NodeRequests(
            address=node.address, port=node.port, api_key=node.key
        )
        node_status = await run_in_threadpool(node_requests.get_node_info)
        if not node_status:
            return {
                "address": node.address,
                "port": node.port,
                "status": "inactive",
                "node_info": {},
            }
        return {
            "address": node.address,
            "port": node.port,
            "status": "active",
            "node_info": node_status,
        }
    return None


async def create_user_on_all_nodes(name: str, db: Session):
    """Create a user on every node, including disabled nodes."""
    nodes = crud.get_all_nodes(db)

    async def create_on_node(node):
        node_requests = NodeRequests(
            address=node.address, port=node.port, api_key=node.key
        )
        async with semaphore:
            if await run_in_threadpool(node_requests.check_node):
                await run_in_threadpool(
                    node_requests.create_user, f"{name}-{node.name}"
                )
                logger.info(
                    f"User '{name}-{node.name}' created on node {node.address}:{node.port}"
                )
            else:
                logger.warning(
                    f"Failed to create user '{name}-{node.name}' on node {node.address}:{node.port}"
                )

    semaphore = asyncio.Semaphore(10)
    await asyncio.gather(*(create_on_node(node) for node in nodes))


async def change_user_status_on_all_nodes(
    uuid: str, name: str, status: bool, db: Session
):
    crud.change_user_status(db, uuid, status)
    await sync_user_status_on_nodes(name, status, db)


async def sync_user_status_on_nodes(name: str, status: bool, db: Session):
    """Propagate a persisted user status to node APIs."""
    nodes = crud.get_all_nodes(db)

    async def change_on_node(node):
        node_request = NodeRequests(
            address=node.address, port=node.port, api_key=node.key
        )
        async with semaphore:
            if await run_in_threadpool(node_request.check_node):
                await run_in_threadpool(
                    node_request.change_user_status, f"{name}-{node.name}", status
                )
                logger.info(
                    f"User '{name}-{node.name}' changed status on node {node.address}:{node.port}"
                )
            else:
                logger.warning(
                    f"Failed to change user status '{name}-{node.name}' on node {node.address}:{node.port}"
                )

    semaphore = asyncio.Semaphore(10)
    await asyncio.gather(*(change_on_node(node) for node in nodes))


def sync_user_status_in_background(uuid: str, name: str, status: bool) -> None:
    """Synchronize a user's status after the API response using a fresh DB session."""
    db = sessionLocal()
    try:
        asyncio.run(change_user_status_on_all_nodes(uuid, name, status, db))
    except Exception:
        logger.exception("Background node status synchronization failed for %s", name)
    finally:
        db.close()


async def download_ovpn_client_from_node(
    uuid: str, node_id: int, db: Session
) -> Response | None:
    """Download an OVPN client from an enabled node."""
    node = crud.get_node_by_id(db, node_id)
    user = crud.get_user_by_uuid(db, uuid)
    if not node or not node.status or not user:
        return None

    node_requests = NodeRequests(address=node.address, port=node.port, api_key=node.key)
    result = await run_in_threadpool(
        node_requests.download_ovpn_client, f"{user.name}-{node.name}"
    )
    if result:
        logger.info(
            f"OVPN client downloaded for user '{user.name}-{node.name}' on node {node.address}:{node.port}"
        )
        return result
    return None


async def delete_user_on_all_nodes(name: str, db: Session) -> bool:
    """Delete a user from every node, including disabled nodes."""
    nodes = crud.get_all_nodes(db)

    async def delete_from_node(node):
        node_requests = NodeRequests(
            address=node.address, port=node.port, api_key=node.key
        )
        async with semaphore:
            if await run_in_threadpool(node_requests.check_node):
                await run_in_threadpool(
                    node_requests.delete_user, f"{name}-{node.name}"
                )
                logger.info(
                    f"User '{name}-{node.name}' deleted on node {node.address}:{node.port}"
                )
            else:
                logger.warning(
                    f"Failed to delete user '{name}-{node.name}' on node {node.address}:{node.port}"
                )

    semaphore = asyncio.Semaphore(10)
    await asyncio.gather(*(delete_from_node(node) for node in nodes))
    return bool(nodes)


async def get_users_used_traffic(node: Node, db: Session) -> dict:
    """Get user usage from a node regardless of enabled state."""
    node_requests = NodeRequests(address=node.address, port=node.port, api_key=node.key)
    response = await run_in_threadpool(node_requests.get_users_usage)

    if not response:
        return {}
    return response.get("users", {})


async def get_node_logs_handler(
    node_id: int, db: Session, lines: int = 100, follow: bool = False, level: str = ""
):
    """Get logs from any node, including disabled nodes."""
    node = crud.get_node_by_id(db, node_id)
    if node:
        node_requests = NodeRequests(
            address=node.address, port=node.port, api_key=node.key
        )
        logs = await run_in_threadpool(
            node_requests.get_logs, lines=lines, follow=follow, level=level
        )
        if logs is not False:
            return logs
    return {"lines": [], "total_lines": 0}
