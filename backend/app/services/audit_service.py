import logging
from typing import Any, Dict, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.models.audit import AuditEvent

logger = logging.getLogger("talentlens.audit")


class AuditService:
    """Service for creating and querying immutable audit events."""

    async def log_event(
        self,
        job_id: Optional[str],
        user_id: str,
        action: str,
        entity_type: str,
        entity_id: str,
        details: Optional[Dict[str, Any]],
        session: AsyncSession,
        screening_run_id: Optional[str] = None,
    ) -> AuditEvent:
        clean_metadata = details or {}
        sensitive_keys = {"password", "secret", "token", "key", "api_key", "credentials"}
        sanitized_meta = {
            k: v for k, v in clean_metadata.items()
            if k.lower() not in sensitive_keys
        }

        event = AuditEvent(
            actor_user_id=user_id,
            job_id=job_id,
            screening_run_id=screening_run_id,
            event_type=action,
            target_type=entity_type,
            target_id=entity_id,
            metadata_json=sanitized_meta,
        )
        session.add(event)
        return event


async def record_audit_event(
    db: AsyncSession,
    actor_user_id: str,
    event_type: str,
    target_type: str,
    target_id: str,
    job_id: Optional[str] = None,
    screening_run_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> AuditEvent:
    service = AuditService()
    event = await service.log_event(
        job_id=job_id,
        user_id=actor_user_id,
        action=event_type,
        entity_type=target_type,
        entity_id=target_id,
        details=metadata,
        session=db,
        screening_run_id=screening_run_id,
    )
    await db.commit()
    await db.refresh(event)
    return event
