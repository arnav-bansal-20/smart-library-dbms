from datetime import datetime, timezone
from typing import Optional, Any


def log_audit_event(
    mongo_db,
    action: str,
    actor_id: Optional[int],
    actor_email: str,
    actor_role: str,
    target_type: str,
    target_id: Optional[Any] = None,
    details: Optional[str] = None,
) -> None:
    """
    Records security-sensitive and administrative actions into MongoDB `audit_logs`
    for traceability and compliance.
    """
    try:
        mongo_db.audit_logs.insert_one({
            "action": action,
            "actor_id": actor_id,
            "actor_email": actor_email,
            "actor_role": actor_role,
            "target_type": target_type,
            "target_id": target_id,
            "details": details,
            "timestamp": datetime.now(timezone.utc),
        })
    except Exception:
        pass
