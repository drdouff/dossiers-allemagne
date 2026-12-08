from collections import Counter
from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import DEADLINE_ALERT_DAYS, PASSPORT_ALERT_DAYS
from ..database import get_db
from ..models import AuditLog, Deadline, DocumentTemplate, Intake, Student, StudentDocument, User, School
from ..schemas import Alert, AuditOut, Dashboard, DeadlineOut
from ..security import get_current_user
from ..services import student_out

router = APIRouter(prefix="/api", tags=["dashboard"])


def _name(s: Student) -> str:
    return f"{s.last_name} {s.first_name}"


def compute_alerts(db: Session, intake_id: int | None = None) -> list[Alert]:
    today = date.today()
    alerts: list[Alert] = []
    stmt = select(Student)
    if intake_id:
        stmt = stmt.where(Student.intake_id == intake_id)
    for s in db.scalars(stmt).all():
        if s.passport_expiry_date:
            days = (s.passport_expiry_date - today).days
            if days < 0:
                alerts.append(Alert(level="danger", kind="passeport", message="Passeport expiré", student_id=s.id, student_name=_name(s), due_date=s.passport_expiry_date))
            elif days <= PASSPORT_ALERT_DAYS:
                alerts.append(Alert(level="warning", kind="passeport", message=f"Passeport expire dans {days} jours", student_id=s.id, student_name=_name(s), due_date=s.passport_expiry_date))
        elif s.visa_status in ("non_commence", "rdv_pris"):
            alerts.append(Alert(level="info", kind="passeport", message="Date d'expiration du passeport non renseignée", student_id=s.id, student_name=_name(s)))
        if s.visa_appointment_date and s.visa_status == "rdv_pris":
            days = (s.visa_appointment_date - today).days
            if 0 <= days <= DEADLINE_ALERT_DAYS:
                alerts.append(Alert(level="warning", kind="visa", message=f"Rendez-vous visa dans {days} jours", student_id=s.id, student_name=_name(s), due_date=s.visa_appointment_date))
        if s.departure_date and s.visa_status != "accorde":
            days = (s.departure_date - today).days
            if 0 <= days <= 60:
                alerts.append(Alert(level="danger", kind="depart", message=f"Départ dans {days} jours sans visa accordé", student_id=s.id, student_name=_name(s), due_date=s.departure_date))
        for d in s.deadlines:
            if d.done:
                continue
            days = (d.due_date - today).days
            if days < 0:
                alerts.append(Alert(level="danger", kind="echeance", message=f"Échéance dépassée : {d.title}", student_id=s.id, student_name=_name(s), due_date=d.due_date))
            elif days <= DEADLINE_ALERT_DAYS:
                alerts.append(Alert(level="warning", kind="echeance", message=f"{d.title} dans {days} jours", student_id=s.id, student_name=_name(s), due_date=d.due_date))
    order = {"danger": 0, "warning": 1, "info": 2}
    alerts.sort(key=lambda a: (order[a.level], a.due_date or date.max))
    return alerts


@router.get("/dashboard", response_model=Dashboard)
def dashboard(intake_id: int | None = None, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    stmt = select(Student)
    if intake_id:
        stmt = stmt.where(Student.intake_id == intake_id)
    students = db.scalars(stmt).all()
    docs = [d for s in students for d in s.documents]
    today = date.today()
    upcoming = sorted(
        (s for s in students if s.departure_date and s.departure_date >= today),
        key=lambda s: s.departure_date,
    )[:10]
    return Dashboard(
        intakes=db.scalar(select(func.count(Intake.id))) or 0,
        open_intakes=db.scalar(select(func.count(Intake.id)).where(Intake.status == "ouverte")) or 0,
        students=len(students),
        templates=db.scalar(select(func.count(DocumentTemplate.id))) or 0,
        schools=db.scalar(select(func.count(School.id))) or 0,
        documents_by_status=dict(Counter(d.status for d in docs)),
        visa_by_status=dict(Counter(s.visa_status for s in students)),
        recognition_by_status=dict(Counter(s.recognition_status for s in students)),
        german_levels=dict(Counter(s.german_level or "non renseigné" for s in students)),
        alerts=compute_alerts(db, intake_id),
        upcoming_departures=[student_out(s) for s in upcoming],
    )


@router.get("/alerts", response_model=list[Alert])
def alerts(intake_id: int | None = None, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return compute_alerts(db, intake_id)


@router.get("/deadlines", response_model=list[DeadlineOut])
def all_deadlines(include_done: bool = False, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    stmt = select(Deadline).order_by(Deadline.due_date)
    if not include_done:
        stmt = stmt.where(Deadline.done.is_(False))
    out = []
    for d in db.scalars(stmt).all():
        item = DeadlineOut.model_validate(d)
        item.student_name = _name(d.student)
        out.append(item)
    return out


@router.get("/audit", response_model=list[AuditOut])
def audit_logs(limit: int = Query(200, le=1000), db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)).all()
