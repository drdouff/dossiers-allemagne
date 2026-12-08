import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit, pdf_engine
from ..config import TEMPLATES_DIR
from ..database import get_db
from ..models import DocumentTemplate, StudentDocument, TemplateField, User
from ..schemas import TemplateDetail, TemplateFieldCreate, TemplateFieldOut, TemplateFieldUpdate, TemplateOut, TemplateUpdate
from ..security import get_current_user, require_admin
from ..services import get_or_404, template_bytes, template_out
from ..student_fields import ALL_FIELD_KEYS, ALL_FIELDS, guess_mapping

router = APIRouter(prefix="/api/templates", tags=["templates"])
MAX_TEMPLATE_SIZE = 30 * 1024 * 1024


def _check_mapping(mapping: str | None) -> None:
    if mapping and mapping not in ALL_FIELD_KEYS:
        raise HTTPException(status_code=400, detail=f"Correspondance inconnue : {mapping}")


def _refresh_kind(template: DocumentTemplate) -> None:
    sources = {f.source for f in template.fields}
    template.kind = "mixed" if sources == {"acroform", "overlay"} else ("acroform" if "acroform" in sources else "flat")


@router.get("/student-fields")
def student_fields(_: User = Depends(get_current_user)):
    return ALL_FIELDS


@router.get("", response_model=list[TemplateOut])
def list_templates(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return [template_out(t) for t in db.scalars(select(DocumentTemplate).order_by(DocumentTemplate.name)).all()]


@router.post("", response_model=TemplateDetail, status_code=201)
async def upload_template(
    file: UploadFile = File(...),
    name: str = Form(...),
    description: str | None = Form(None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    data = await file.read()
    if len(data) > MAX_TEMPLATE_SIZE:
        raise HTTPException(status_code=413, detail="Fichier trop volumineux (30 Mo max)")
    if not data.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Le fichier doit être un PDF")
    try:
        info = pdf_engine.analyze_pdf(data)
    except Exception:
        raise HTTPException(status_code=400, detail="PDF illisible ou protégé")
    stored = f"{uuid.uuid4().hex}.pdf"
    (TEMPLATES_DIR / stored).write_bytes(data)
    template = DocumentTemplate(
        name=name.strip() or (file.filename or "Document"),
        description=description,
        original_filename=file.filename or stored,
        stored_filename=stored,
        page_count=info.page_count,
        page_sizes=info.page_sizes,
        kind=info.kind,
        fields=[
            TemplateField(
                name=f.name,
                label=f.name,
                source="acroform",
                field_type=f.field_type,
                options=f.options,
                page=f.page,
                x=f.x,
                y=f.y,
                width=f.width,
                height=f.height,
                font_size=10,
                mapping=guess_mapping(f.name),
            )
            for f in info.fields
        ],
    )
    db.add(template)
    db.flush()
    audit.log(db, user, "création", "modèle", template.id, f"{template.name} ({len(info.fields)} champs détectés)")
    db.commit()
    return template_out(template, TemplateDetail)


@router.get("/{template_id}", response_model=TemplateDetail)
def get_template(template_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return template_out(get_or_404(db, DocumentTemplate, template_id, "Modèle"), TemplateDetail)


@router.put("/{template_id}", response_model=TemplateDetail)
def update_template(template_id: int, body: TemplateUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    template = get_or_404(db, DocumentTemplate, template_id, "Modèle")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(template, k, v)
    audit.log(db, user, "modification", "modèle", template.id, template.name)
    db.commit()
    return template_out(template, TemplateDetail)


@router.delete("/{template_id}", status_code=204)
def delete_template(template_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    template = get_or_404(db, DocumentTemplate, template_id, "Modèle")
    (TEMPLATES_DIR / template.stored_filename).unlink(missing_ok=True)
    audit.log(db, admin, "suppression", "modèle", template.id, template.name)
    db.delete(template)
    db.commit()


@router.get("/{template_id}/file")
def template_file(template_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    template = get_or_404(db, DocumentTemplate, template_id, "Modèle")
    return FileResponse(TEMPLATES_DIR / template.stored_filename, media_type="application/pdf", filename=template.original_filename)


@router.get("/{template_id}/pages/{page}.png")
def template_page(template_id: int, page: int, scale: float = Query(1.5, ge=0.5, le=4), db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    template = get_or_404(db, DocumentTemplate, template_id, "Modèle")
    try:
        png = pdf_engine.render_page(template_bytes(template), page, scale)
    except IndexError:
        raise HTTPException(status_code=404, detail="Page introuvable")
    return Response(png, media_type="image/png", headers={"Cache-Control": "private, max-age=3600"})


@router.post("/{template_id}/fields", response_model=TemplateFieldOut, status_code=201)
def add_field(template_id: int, body: TemplateFieldCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    template = get_or_404(db, DocumentTemplate, template_id, "Modèle")
    _check_mapping(body.mapping)
    if body.page < 0 or body.page >= template.page_count:
        raise HTTPException(status_code=400, detail="Page invalide")
    field = TemplateField(template_id=template.id, source="overlay", **body.model_dump())
    db.add(field)
    db.flush()
    db.refresh(template)
    _refresh_kind(template)
    audit.log(db, user, "modification", "modèle", template.id, f"{template.name} : zone « {field.name} » ajoutée")
    db.commit()
    return field


@router.put("/{template_id}/fields/{field_id}", response_model=TemplateFieldOut)
def update_field(template_id: int, field_id: int, body: TemplateFieldUpdate, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    field = get_or_404(db, TemplateField, field_id, "Champ")
    if field.template_id != template_id:
        raise HTTPException(status_code=404, detail="Champ introuvable")
    data = body.model_dump(exclude_unset=True)
    _check_mapping(data.get("mapping"))
    if field.source == "acroform":
        data = {k: v for k, v in data.items() if k in ("label", "mapping", "default_value")}
    for k, v in data.items():
        setattr(field, k, v)
    db.commit()
    return field


@router.delete("/{template_id}/fields/{field_id}", status_code=204)
def delete_field(template_id: int, field_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    field = get_or_404(db, TemplateField, field_id, "Champ")
    if field.template_id != template_id:
        raise HTTPException(status_code=404, detail="Champ introuvable")
    if field.source == "acroform":
        raise HTTPException(status_code=400, detail="Les champs intégrés au PDF ne peuvent pas être supprimés")
    template = field.template
    key = str(field.id)
    for doc in db.scalars(select(StudentDocument).where(StudentDocument.template_id == template.id)):
        if doc.values and key in doc.values:
            doc.values = {k: v for k, v in doc.values.items() if k != key}
    db.delete(field)
    db.flush()
    db.refresh(template)
    _refresh_kind(template)
    audit.log(db, user, "modification", "modèle", template.id, f"{template.name} : zone « {field.name} » supprimée")
    db.commit()
