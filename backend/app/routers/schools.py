from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit
from ..database import get_db
from ..models import Employer, School, User
from ..schemas import EmployerBase, EmployerOut, SchoolBase, SchoolOut
from ..security import get_current_user, require_admin
from ..services import get_or_404, school_out, school_students, sync_student_employers

router = APIRouter(prefix="/api/schools", tags=["schools"])


def _sync(db: Session, school: School) -> None:
    db.flush()
    db.refresh(school)
    for student in school_students(school):
        sync_student_employers(db, student)


@router.get("", response_model=list[SchoolOut])
def list_schools(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return [school_out(s) for s in db.scalars(select(School).order_by(School.name)).all()]


@router.post("", response_model=SchoolOut, status_code=201)
def create_school(body: SchoolBase, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    school = School(**body.model_dump())
    db.add(school)
    db.flush()
    audit.log(db, user, "création", "école", school.id, school.name)
    db.commit()
    return school_out(school)


@router.get("/{school_id}", response_model=SchoolOut)
def get_school(school_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return school_out(get_or_404(db, School, school_id, "École"))


@router.put("/{school_id}", response_model=SchoolOut)
def update_school(school_id: int, body: SchoolBase, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    school = get_or_404(db, School, school_id, "École")
    for k, v in body.model_dump().items():
        setattr(school, k, v)
    audit.log(db, user, "modification", "école", school.id, school.name)
    db.commit()
    return school_out(school)


@router.delete("/{school_id}", status_code=204)
def delete_school(school_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    school = get_or_404(db, School, school_id, "École")
    students = school_students(school)
    audit.log(db, admin, "suppression", "école", school.id, school.name)
    for student in students:
        student.school_id = None
        for doc in student.documents:
            doc.employer1_id = doc.employer2_id = None
    db.delete(school)
    db.commit()


@router.post("/{school_id}/employers", response_model=EmployerOut, status_code=201)
def add_employer(school_id: int, body: EmployerBase, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    school = get_or_404(db, School, school_id, "École")
    employer = Employer(school_id=school.id, **body.model_dump())
    db.add(employer)
    _sync(db, school)
    audit.log(db, user, "création", "employeur", employer.id, f"{employer.last_name} {employer.first_name} ({school.name})")
    db.commit()
    return employer


def _employer(db: Session, school_id: int, employer_id: int) -> Employer:
    employer = get_or_404(db, Employer, employer_id, "Employeur")
    if employer.school_id != school_id:
        raise HTTPException(status_code=404, detail="Employeur introuvable")
    return employer


@router.put("/{school_id}/employers/{employer_id}", response_model=EmployerOut)
def update_employer(school_id: int, employer_id: int, body: EmployerBase, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    employer = _employer(db, school_id, employer_id)
    for k, v in body.model_dump().items():
        setattr(employer, k, v)
    audit.log(db, user, "modification", "employeur", employer.id, f"{employer.last_name} {employer.first_name}")
    db.commit()
    return employer


@router.delete("/{school_id}/employers/{employer_id}", status_code=204)
def delete_employer(school_id: int, employer_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    employer = _employer(db, school_id, employer_id)
    school = employer.school
    for student in school_students(school):
        for doc in student.documents:
            if doc.employer1_id == employer.id:
                doc.employer1_id = None
            if doc.employer2_id == employer.id:
                doc.employer2_id = None
    audit.log(db, user, "suppression", "employeur", employer.id, f"{employer.last_name} {employer.first_name}")
    db.delete(employer)
    _sync(db, school)
    db.commit()
