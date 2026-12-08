import io
import uuid
import zipfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .. import audit
from ..config import ATTACHMENTS_DIR
from ..database import get_db
from ..exports import students_workbook
from ..models import Attachment, Deadline, DocumentTemplate, Intake, School, Student, StudentDocument, User
from ..schemas import (
    AttachmentOut,
    AuditOut,
    DeadlineCreate,
    DeadlineOut,
    DeadlineUpdate,
    StudentCreate,
    StudentDocumentCreate,
    StudentDocumentOut,
    StudentOut,
    StudentUpdate,
)
from ..models import AuditLog
from ..security import get_current_user
from ..services import (
    document_filename,
    document_out,
    ensure_intake_documents,
    get_or_404,
    assign_default_employers,
    render_document,
    safe_filename,
    student_out,
)

router = APIRouter(prefix="/api/students", tags=["students"])

ATTACHMENT_CATEGORIES = {
    "passeport", "acte_naissance", "photo", "diplome", "releve_notes", "certificat_allemand",
    "cv", "lettre_motivation", "contrat", "casier_judiciaire", "certificat_medical", "autre",
}
MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024


def _filtered(db: Session, intake_id, q, visa_status, recognition_status, german_level):
    stmt = select(Student)
    if intake_id:
        stmt = stmt.where(Student.intake_id == intake_id)
    if visa_status:
        stmt = stmt.where(Student.visa_status == visa_status)
    if recognition_status:
        stmt = stmt.where(Student.recognition_status == recognition_status)
    if german_level:
        stmt = stmt.where(Student.german_level == german_level)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Student.last_name.ilike(like),
                Student.first_name.ilike(like),
                Student.passport_number.ilike(like),
                Student.email.ilike(like),
                Student.phone.ilike(like),
            )
        )
    return db.scalars(stmt.order_by(Student.last_name, Student.first_name)).all()


@router.get("", response_model=list[StudentOut])
def list_students(
    intake_id: int | None = None,
    q: str | None = None,
    visa_status: str | None = None,
    recognition_status: str | None = None,
    german_level: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return [student_out(s) for s in _filtered(db, intake_id, q, visa_status, recognition_status, german_level)]


@router.get("/export.xlsx")
def export_students(
    intake_id: int | None = None,
    q: str | None = None,
    visa_status: str | None = None,
    recognition_status: str | None = None,
    german_level: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    students = _filtered(db, intake_id, q, visa_status, recognition_status, german_level)
    return StreamingResponse(
        iter([students_workbook(students)]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="etudiants.xlsx"'},
    )


@router.post("", response_model=StudentOut, status_code=201)
def create_student(body: StudentCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_or_404(db, Intake, body.intake_id, "Rentrée")
    if body.school_id:
        get_or_404(db, School, body.school_id, "École")
    student = Student(**body.model_dump())
    db.add(student)
    db.flush()
    db.refresh(student)
    ensure_intake_documents(db, student)
    audit.log(db, user, "création", "étudiant", student.id, f"{student.last_name} {student.first_name}", student.id)
    db.commit()
    return student_out(student)


@router.get("/{student_id}", response_model=StudentOut)
def get_student(student_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return student_out(get_or_404(db, Student, student_id, "Étudiant"))


@router.put("/{student_id}", response_model=StudentOut)
def update_student(student_id: int, body: StudentUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    student = get_or_404(db, Student, student_id, "Étudiant")
    intake_changed = body.intake_id != student.intake_id
    if intake_changed:
        get_or_404(db, Intake, body.intake_id, "Rentrée")
    school_changed = body.school_id != student.school_id
    if school_changed and body.school_id:
        get_or_404(db, School, body.school_id, "École")
    changes = []
    for k, v in body.model_dump().items():
        if getattr(student, k) != v:
            changes.append(k)
            setattr(student, k, v)
    db.flush()
    if intake_changed or school_changed:
        db.refresh(student)
        ensure_intake_documents(db, student)
    if changes:
        audit.log(db, user, "modification", "étudiant", student.id, "Champs : " + ", ".join(changes), student.id)
    db.commit()
    return student_out(student)


@router.delete("/{student_id}", status_code=204)
def delete_student(student_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    student = get_or_404(db, Student, student_id, "Étudiant")
    for a in student.attachments:
        (ATTACHMENTS_DIR / a.stored_filename).unlink(missing_ok=True)
    audit.log(db, user, "suppression", "étudiant", student.id, f"{student.last_name} {student.first_name}", student.id)
    db.delete(student)
    db.commit()


# --- Documents of a student ---
@router.get("/{student_id}/documents", response_model=list[StudentDocumentOut])
def list_documents(student_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    student = get_or_404(db, Student, student_id, "Étudiant")
    return [document_out(d) for d in sorted(student.documents, key=lambda d: d.template.name.lower())]


@router.post("/{student_id}/documents", response_model=StudentDocumentOut, status_code=201)
def add_document(student_id: int, body: StudentDocumentCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    student = get_or_404(db, Student, student_id, "Étudiant")
    template = get_or_404(db, DocumentTemplate, body.template_id, "Modèle")
    if any(d.template_id == template.id for d in student.documents):
        raise HTTPException(status_code=400, detail="Ce document est déjà associé à l'étudiant")
    doc = StudentDocument(student_id=student.id, template_id=template.id)
    assign_default_employers(doc, student.host_school)
    db.add(doc)
    db.flush()
    db.refresh(doc)
    audit.log(db, user, "création", "document", doc.id, template.name, student.id)
    db.commit()
    return document_out(doc)


@router.get("/{student_id}/dossier.zip")
def download_dossier(student_id: int, include_attachments: bool = True, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    student = get_or_404(db, Student, student_id, "Étudiant")
    buf = io.BytesIO()
    used: set[str] = set()

    def unique(name: str) -> str:
        stem, dot, ext = name.rpartition(".")
        if not dot:
            stem, ext = name, ""
        candidate, n = name, 2
        while candidate in used:
            candidate = f"{stem}_{n}{dot}{ext}"
            n += 1
        used.add(candidate)
        return candidate

    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for doc in student.documents:
            zf.writestr(unique(f"documents/{document_filename(doc)}"), render_document(doc))
        if include_attachments:
            for a in student.attachments:
                path = ATTACHMENTS_DIR / a.stored_filename
                if path.exists():
                    zf.write(path, unique(f"pieces/{a.category}/{safe_filename(a.original_filename)}"))
    name = safe_filename(f"dossier_{student.last_name}_{student.first_name}") + ".zip"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )


# --- Attachments ---
@router.get("/{student_id}/attachments", response_model=list[AttachmentOut])
def list_attachments(student_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return get_or_404(db, Student, student_id, "Étudiant").attachments


@router.post("/{student_id}/attachments", response_model=AttachmentOut, status_code=201)
async def upload_attachment(
    student_id: int,
    file: UploadFile = File(...),
    category: str = Form("autre"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    student = get_or_404(db, Student, student_id, "Étudiant")
    if category not in ATTACHMENT_CATEGORIES:
        raise HTTPException(status_code=400, detail="Catégorie inconnue")
    data = await file.read()
    if len(data) > MAX_ATTACHMENT_SIZE:
        raise HTTPException(status_code=413, detail="Fichier trop volumineux (20 Mo max)")
    suffix = Path(file.filename or "").suffix.lower()[:10]
    stored = f"{uuid.uuid4().hex}{suffix}"
    (ATTACHMENTS_DIR / stored).write_bytes(data)
    att = Attachment(
        student_id=student.id,
        category=category,
        original_filename=file.filename or stored,
        stored_filename=stored,
        content_type=file.content_type,
        size=len(data),
    )
    db.add(att)
    db.flush()
    audit.log(db, user, "ajout", "pièce", att.id, f"{category} : {att.original_filename}", student.id)
    db.commit()
    return att


@router.get("/{student_id}/attachments/{attachment_id}")
def download_attachment(student_id: int, attachment_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    att = get_or_404(db, Attachment, attachment_id, "Pièce")
    if att.student_id != student_id:
        raise HTTPException(status_code=404, detail="Pièce introuvable")
    path = ATTACHMENTS_DIR / att.stored_filename
    if not path.exists():
        raise HTTPException(status_code=410, detail="Fichier manquant")
    return FileResponse(path, media_type=att.content_type or "application/octet-stream", filename=att.original_filename)


@router.delete("/{student_id}/attachments/{attachment_id}", status_code=204)
def delete_attachment(student_id: int, attachment_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    att = get_or_404(db, Attachment, attachment_id, "Pièce")
    if att.student_id != student_id:
        raise HTTPException(status_code=404, detail="Pièce introuvable")
    (ATTACHMENTS_DIR / att.stored_filename).unlink(missing_ok=True)
    audit.log(db, user, "suppression", "pièce", att.id, att.original_filename, student_id)
    db.delete(att)
    db.commit()


# --- Deadlines ---
def _deadline_out(d: Deadline) -> DeadlineOut:
    out = DeadlineOut.model_validate(d)
    out.student_name = f"{d.student.last_name} {d.student.first_name}"
    return out


@router.get("/{student_id}/deadlines", response_model=list[DeadlineOut])
def list_deadlines(student_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    student = get_or_404(db, Student, student_id, "Étudiant")
    return [_deadline_out(d) for d in sorted(student.deadlines, key=lambda d: d.due_date)]


@router.post("/{student_id}/deadlines", response_model=DeadlineOut, status_code=201)
def create_deadline(student_id: int, body: DeadlineCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    student = get_or_404(db, Student, student_id, "Étudiant")
    d = Deadline(student_id=student.id, **body.model_dump())
    db.add(d)
    db.flush()
    db.refresh(d)
    audit.log(db, user, "création", "échéance", d.id, d.title, student.id)
    db.commit()
    return _deadline_out(d)


@router.put("/{student_id}/deadlines/{deadline_id}", response_model=DeadlineOut)
def update_deadline(student_id: int, deadline_id: int, body: DeadlineUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    d = get_or_404(db, Deadline, deadline_id, "Échéance")
    if d.student_id != student_id:
        raise HTTPException(status_code=404, detail="Échéance introuvable")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(d, k, v)
    audit.log(db, user, "modification", "échéance", d.id, d.title, student_id)
    db.commit()
    return _deadline_out(d)


@router.delete("/{student_id}/deadlines/{deadline_id}", status_code=204)
def delete_deadline(student_id: int, deadline_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    d = get_or_404(db, Deadline, deadline_id, "Échéance")
    if d.student_id != student_id:
        raise HTTPException(status_code=404, detail="Échéance introuvable")
    audit.log(db, user, "suppression", "échéance", d.id, d.title, student_id)
    db.delete(d)
    db.commit()


@router.get("/{student_id}/history", response_model=list[AuditOut])
def student_history(student_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    get_or_404(db, Student, student_id, "Étudiant")
    return db.scalars(
        select(AuditLog).where(AuditLog.student_id == student_id).order_by(AuditLog.created_at.desc()).limit(200)
    ).all()
