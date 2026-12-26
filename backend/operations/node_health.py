import asyncio
from datetime import datetime, timezone

from fastapi.concurrency import run_in_threadpool

from backend.db.engine import sessionLocal
from backend.db.models import Node
from backend.logger import logger
from backend.node.health import is_node_online
from backend.node.requests import NodeRequests


async def check_node_health() -> None:
    """Refresh enabled nodes' cached health with bounded, short-timeout probes."""
    db = sessionLocal()
    semaphore = asyncio.Semaphore(10)
    try:
        nodes = db.query(Node).filter(Node.status.is_(True)).all()

        async def probe(node: Node):
            async with semaphore:
                request = NodeRequests(
                    address=node.address,
                    port=node.port,
                    api_key=node.key,
                    tunnel_address=node.tunnel_address or "ovpanel.com",
                    protocol=node.protocol,
                    ovpn_port=node.ovpn_port,
                )
                try:
                    return await run_in_threadpool(request.get_health_data)
                except Exception:
                    logger.exception("Health probe crashed for node %s", node.name)
                    return None

        results = await asyncio.gather(*(probe(node) for node in nodes))
        now = datetime.now(timezone.utc)
        for node, health_data in zip(nodes, results):
            if health_data is not None:
                was_online = is_node_online(node, now)
                node.last_seen_at = now
                node.health_data = health_data
                if not was_online:
                    logger.info("Node %s is reachable", node.name)
            elif not is_node_online(node, now):
                node.health_data = None
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Failed to refresh node health")
    finally:
        db.close()
