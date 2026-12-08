from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit
from ..database import get_db
from ..exports import students_workbook
from ..models import DocumentTemplate, Intake, School, User
from ..schemas import IntakeCreate, IntakeOut, IntakeUpdate
from ..security import get_current_user, require_admin
from ..services import ensure_intake_documents, get_or_404, intake_out, safe_filename

router = APIRouter(prefix="/api/intakes", tags=["intakes"])


def _templates(db: Session, ids: list[int]) -> list[DocumentTemplate]:
    return [get_or_404(db, DocumentTemplate, i, "Modèle") for i in dict.fromkeys(ids)]


def _schools(db: Session, ids: list[int]) -> list[School]:
    return [get_or_404(db, School, i, "École") for i in dict.fromkeys(ids)]


@router.get("", response_model=list[IntakeOut])
def list_intakes(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    intakes = db.scalars(select(Intake).order_by(Intake.year.desc(), Intake.id.desc())).all()
    return [intake_out(i) for i in intakes]


@router.post("", response_model=IntakeOut, status_code=201)
def create_intake(body: IntakeCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    data = body.model_dump(exclude={"template_ids", "school_ids"})
    intake = Intake(**data, templates=_templates(db, body.template_ids), schools=_schools(db, body.school_ids))
    db.add(intake)
    db.flush()
    audit.log(db, user, "création", "rentrée", intake.id, intake.name)
    db.commit()
    return intake_out(intake)


@router.get("/{intake_id}", response_model=IntakeOut)
def get_intake(intake_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return intake_out(get_or_404(db, Intake, intake_id, "Rentrée"))


@router.put("/{intake_id}", response_model=IntakeOut)
def update_intake(intake_id: int, body: IntakeUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    intake = get_or_404(db, Intake, intake_id, "Rentrée")
    data = body.model_dump(exclude_unset=True)
    template_ids = data.pop("template_ids", None)
    school_ids = data.pop("school_ids", None)
    if school_ids is not None:
        intake.schools = _schools(db, school_ids)
    for k, v in data.items():
        setattr(intake, k, v)
    if template_ids is not None:
        intake.templates = _templates(db, template_ids)
        db.flush()
        for student in intake.students:
            ensure_intake_documents(db, student)
    audit.log(db, user, "modification", "rentrée", intake.id, intake.name)
    db.commit()
    return intake_out(intake)


@router.delete("/{intake_id}", status_code=204)
def delete_intake(intake_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    intake = get_or_404(db, Intake, intake_id, "Rentrée")
    audit.log(db, admin, "suppression", "rentrée", intake.id, intake.name)
    db.delete(intake)
    db.commit()


@router.get("/{intake_id}/export.xlsx")
def export_intake(intake_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    intake = get_or_404(db, Intake, intake_id, "Rentrée")
    data = students_workbook(intake.students, title=intake.name)
    filename = safe_filename(f"etudiants_{intake.name}") + ".xlsx"
    return StreamingResponse(
        iter([data]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
