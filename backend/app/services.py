import re
import unicodedata

from fastapi import HTTPException
from sqlalchemy.orm import Session

from . import pdf_engine
from .config import TEMPLATES_DIR
from .models import DocumentTemplate, Intake, Student, StudentDocument
from .schemas import DocumentFieldValue, IntakeOut, StudentDocumentDetail, StudentDocumentOut, StudentOut, TemplateOut
from .student_fields import student_value

DONE_STATUSES = {"rempli", "valide", "envoye"}


def get_or_404(db: Session, model, obj_id: int, label: str):
    obj = db.get(model, obj_id)
    if obj is None:
        raise HTTPException(status_code=404, detail=f"{label} introuvable")
    return obj


def safe_filename(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Za-z0-9._-]+", "_", text).strip("_") or "document"


def intake_out(intake: Intake) -> IntakeOut:
    docs = [d for s in intake.students for d in s.documents]
    out = IntakeOut.model_validate(intake)
    out.student_count = len(intake.students)
    out.documents_total = len(docs)
    out.documents_done = sum(1 for d in docs if d.status in DONE_STATUSES)
    return out


def student_out(student: Student) -> StudentOut:
    out = StudentOut.model_validate(student)
    out.intake_name = student.intake.name if student.intake else None
    out.documents_total = len(student.documents)
    out.documents_done = sum(1 for d in student.documents if d.status in DONE_STATUSES)
    return out


def template_out(template: DocumentTemplate, cls=TemplateOut):
    out = cls.model_validate(template)
    out.field_count = len(template.fields)
    out.mapped_count = sum(1 for f in template.fields if f.mapping)
    return out


def ensure_intake_documents(db: Session, student: Student) -> None:
    existing = {d.template_id for d in student.documents}
    for template in student.intake.templates:
        if template.id not in existing:
            student.documents.append(StudentDocument(template_id=template.id))
    db.flush()


def document_out(doc: StudentDocument) -> StudentDocumentOut:
    out = StudentDocumentOut.model_validate(doc)
    out.template_name = doc.template.name
    return out


def _resolve(doc: StudentDocument, field) -> tuple[str, bool]:
    key = str(field.id)
    if key in (doc.values or {}) and doc.values[key] is not None:
        return str(doc.values[key]), True
    if field.mapping:
        return student_value(doc.student, field.mapping), False
    return field.default_value or "", False


def document_detail(doc: StudentDocument) -> StudentDocumentDetail:
    fields = []
    for f in doc.template.fields:
        value, overridden = _resolve(doc, f)
        fields.append(
            DocumentFieldValue(
                field_id=f.id,
                name=f.name,
                label=f.label,
                field_type=f.field_type,
                options=f.options or [],
                mapping=f.mapping,
                source=f.source,
                page=f.page,
                value=value,
                overridden=overridden,
            )
        )
    base = document_out(doc).model_dump()
    return StudentDocumentDetail(
        **base,
        student_name=f"{doc.student.last_name} {doc.student.first_name}",
        page_count=doc.template.page_count,
        page_sizes=doc.template.page_sizes,
        fields=fields,
    )


def template_bytes(template: DocumentTemplate) -> bytes:
    path = TEMPLATES_DIR / template.stored_filename
    if not path.exists():
        raise HTTPException(status_code=410, detail="Fichier PDF du modèle manquant")
    return path.read_bytes()


def render_document(doc: StudentDocument) -> bytes:
    fill_fields = []
    for f in doc.template.fields:
        value, _ = _resolve(doc, f)
        fill_fields.append(
            pdf_engine.FillField(
                name=f.name,
                source=f.source,
                field_type=f.field_type,
                page=f.page,
                x=f.x,
                y=f.y,
                width=f.width,
                height=f.height,
                font_size=f.font_size,
                options=f.options or [],
                value=value,
            )
        )
    return pdf_engine.fill_pdf(template_bytes(doc.template), fill_fields)


def document_filename(doc: StudentDocument) -> str:
    s = doc.student
    return safe_filename(f"{s.last_name}_{s.first_name}_{doc.template.name}") + ".pdf"
