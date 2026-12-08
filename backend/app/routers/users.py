from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit
from ..database import get_db
from ..models import User
from ..schemas import UserCreate, UserOut, UserUpdate
from ..security import hash_password, require_admin
from ..services import get_or_404

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return db.scalars(select(User).order_by(User.full_name)).all()


@router.post("", response_model=UserOut, status_code=201)
def create_user(body: UserCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    email = body.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=400, detail="Cet email est déjà utilisé")
    user = User(email=email, full_name=body.full_name, role=body.role, hashed_password=hash_password(body.password))
    db.add(user)
    db.flush()
    audit.log(db, admin, "création", "utilisateur", user.id, f"{user.full_name} ({user.role})")
    db.commit()
    return user


@router.put("/{user_id}", response_model=UserOut)
def update_user(user_id: int, body: UserUpdate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    user = get_or_404(db, User, user_id, "Utilisateur")
    if user.id == admin.id and (body.role == "agent" or body.is_active is False):
        raise HTTPException(status_code=400, detail="Vous ne pouvez pas retirer vos propres droits")
    data = body.model_dump(exclude_unset=True)
    if data.pop("password", None):
        user.hashed_password = hash_password(body.password)
    for k, v in data.items():
        setattr(user, k, v)
    audit.log(db, admin, "modification", "utilisateur", user.id, user.full_name)
    db.commit()
    return user
