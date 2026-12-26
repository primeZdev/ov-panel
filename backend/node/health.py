from datetime import datetime, timedelta, timezone

NODE_OFFLINE_AFTER = timedelta(minutes=5)


def is_node_online(node, now: datetime | None = None) -> bool:
    """Return whether an enabled node has checked in within the health window."""
    if not node.status or node.last_seen_at is None:
        return False

    now = now or datetime.now(timezone.utc)
    last_seen = node.last_seen_at
    if last_seen.tzinfo is None:
        last_seen = last_seen.replace(tzinfo=timezone.utc)
    return now - last_seen <= NODE_OFFLINE_AFTER
