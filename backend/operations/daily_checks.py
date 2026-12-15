import asyncio
import time

from backend.logger import logger
from backend.db import crud
from backend.db.engine import get_db
from backend.node.task import change_user_status_on_all_nodes, get_users_used_traffic

_ONLINE_USER_TTL_SECONDS = 300
_online_user_seen = {}


def get_online_user_names() -> set[str]:
    """Return users that passed traffic during the recent polling window."""
    now = time.monotonic()
    expired = [
        name
        for name, seen_at in _online_user_seen.items()
        if now - seen_at > _ONLINE_USER_TTL_SECONDS
    ]
    for name in expired:
        _online_user_seen.pop(name, None)
    return set(_online_user_seen)


def _mark_user_online(name: str) -> None:
    _online_user_seen[name] = time.monotonic()


async def enforce_user_limits():
    """Disable users who are expired or exceeded traffic"""
    db = next(get_db())

    try:
        expired_users = crud.get_expired_users(db)
        exceeded_users = crud.get_users_exceeded_traffic(db)

        users_to_disable = {u.id: u for u in expired_users + exceeded_users}.values()

        for user in users_to_disable:
            user.is_active = False
            await change_user_status_on_all_nodes(
                uuid=user.uuid, name=user.name, status=False, db=db
            )
            await asyncio.sleep(0.5)

        db.commit()

    except Exception as e:
        db.rollback()
        logger.error(f"Error in users expiration check -> {e}")

    finally:
        db.close()


async def check_user_used_traffic():
    db = next(get_db())

    try:
        nodes = crud.get_all_nodes(db)

        if not nodes:
            logger.warning("No nodes found")
            return

        all_users = {u.name: u for u in crud.get_all_users(db)}

        for node in nodes:
            try:
                savepoint = db.begin_nested()

                users = await get_users_used_traffic(node, db=db)

                if not users:
                    savepoint.rollback()
                    continue

                for username, used_bytes in users.items():
                    # username format: clientname-nodename, extract clientname
                    node_suffix = f"-{node.name}"
                    if username.endswith(node_suffix):
                        clean_username = username[: -len(node_suffix)]
                    else:
                        clean_username = username.rsplit("-", 1)[0]

                    user = all_users.get(clean_username)

                    if not user:
                        logger.warning(f"User not found: {clean_username}")
                        continue

                    last_usage = user.last_node_usage or 0
                    total_used = user.used or 0

                    if used_bytes >= last_usage:
                        delta = used_bytes - last_usage
                    else:
                        # counter reset / reconnect
                        delta = used_bytes

                    if delta > 0:
                        _mark_user_online(clean_username)

                    user.used = total_used + delta
                    user.last_node_usage = used_bytes

                    logger.info(
                        f"[{clean_username}], last={last_usage}, current={used_bytes}, delta={delta} "
                    )

                db.commit()
                logger.info(f"Traffic data committed for node {node.address}")

            except Exception as e:
                db.rollback()
                logger.error(
                    f"Error while processing node " f"{node.address} -> {e}",
                    exc_info=True,
                )

    except Exception as e:
        db.rollback()

        logger.error(f"Error in check_user_used_traffic -> {e}", exc_info=True)

    finally:
        db.close()
