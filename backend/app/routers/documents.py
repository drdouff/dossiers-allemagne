from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from .. import audit
from ..database import get_db
from ..models import StudentDocument, User
from ..schemas import StudentDocumentDetail, StudentDocumentUpdate
from ..security import get_current_user
from ..services import document_detail, document_filename, get_or_404, render_document

router = APIRouter(prefix="/api/documents", tags=["documents"])

STATUS_LABELS = {"a_remplir": "À remplir", "rempli": "Rempli", "valide": "Validé", "envoye": "Envoyé"}


@router.get("/{doc_id}", response_model=StudentDocumentDetail)
def get_document(doc_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return document_detail(get_or_404(db, StudentDocument, doc_id, "Document"))


@router.put("/{doc_id}", response_model=StudentDocumentDetail)
def update_document(doc_id: int, body: StudentDocumentUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    doc = get_or_404(db, StudentDocument, doc_id, "Document")
    details = []
    if body.values is not None:
        valid_ids = {str(f.id) for f in doc.template.fields}
        unknown = set(body.values) - valid_ids
        if unknown:
            raise HTTPException(status_code=400, detail=f"Champs inconnus : {', '.join(sorted(unknown))}")
        values = dict(doc.values or {})
        for k, v in body.values.items():
            if v is None:
                values.pop(k, None)
            else:
                values[k] = v
        doc.values = values
        details.append("valeurs des champs")
        if doc.status == "a_remplir" and body.status is None:
            doc.status = "rempli"
    school_employers = {e.id: e for e in (doc.student.host_school.employers if doc.student.host_school else [])}
    for slot in ("employer1_id", "employer2_id"):
        if slot in body.model_fields_set:
            value = getattr(body, slot)
            if value is not None and value not in school_employers:
                raise HTTPException(status_code=400, detail="Cet employeur n'appartient pas à l'école de l'étudiant")
            if getattr(doc, slot) != value:
                setattr(doc, slot, value)
                name = school_employers[value].last_name if value else "aucun"
                details.append(f"employeur {slot[8]} → {name}")
    if body.status is not None and body.status != doc.status:
        doc.status = body.status
        details.append(f"statut → {STATUS_LABELS[body.status]}")
    if body.notes is not None:
        doc.notes = body.notes
        details.append("notes")
    if details:
        audit.log(db, user, "modification", "document", doc.id, f"{doc.template.name} : {', '.join(details)}", doc.student_id)
    db.commit()
    db.refresh(doc)
    return document_detail(doc)


@router.post("/{doc_id}/reset", response_model=StudentDocumentDetail)
def reset_document(doc_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    doc = get_or_404(db, StudentDocument, doc_id, "Document")
    doc.values = {}
    audit.log(db, user, "modification", "document", doc.id, f"{doc.template.name} : réinitialisé", doc.student_id)
    db.commit()
    return document_detail(doc)


@router.delete("/{doc_id}", status_code=204)
def delete_document(doc_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    doc = get_or_404(db, StudentDocument, doc_id, "Document")
    audit.log(db, user, "suppression", "document", doc.id, doc.template.name, doc.student_id)
    db.delete(doc)
    db.commit()


@router.get("/{doc_id}/pdf")
def download_pdf(doc_id: int, download: bool = Query(False), db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    doc = get_or_404(db, StudentDocument, doc_id, "Document")
    disposition = "attachment" if download else "inline"
    return Response(
        render_document(doc),
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disposition}; filename="{document_filename(doc)}"'},
    )
