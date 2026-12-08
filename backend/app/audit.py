from sqlalchemy.orm import Session

from .models import AuditLog, User


def log(
    db: Session,
    user: User | None,
    action: str,
    entity_type: str,
    entity_id: int | None = None,
    details: str | None = None,
    student_id: int | None = None,
) -> None:
    db.add(
        AuditLog(
            user_id=user.id if user else None,
            user_name=user.full_name if user else None,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            student_id=student_id,
            details=details,
        )
    )
