from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, select, text

from .config import ADMIN_EMAIL, ADMIN_PASSWORD, CORS_ORIGINS
from .database import Base, SessionLocal, engine
from .models import User
from .routers import auth, dashboard, documents, intakes, schools, students, templates, users
from .security import hash_password


# Columns added after the first release; create_all() does not alter existing tables.
_ADDED_COLUMNS = {
    "students": {"school_id": "INTEGER REFERENCES schools(id) ON DELETE SET NULL"},
    "student_documents": {
        "employer1_id": "INTEGER REFERENCES employers(id) ON DELETE SET NULL",
        "employer2_id": "INTEGER REFERENCES employers(id) ON DELETE SET NULL",
    },
}


def _migrate() -> None:
    insp = inspect(engine)
    with engine.begin() as conn:
        for table, columns in _ADDED_COLUMNS.items():
            existing = {c["name"] for c in insp.get_columns(table)}
            for name, ddl in columns.items():
                if name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}"))


def init_db() -> None:
    Base.metadata.create_all(engine)
    _migrate()
    with SessionLocal() as db:
        if not db.scalar(select(User).limit(1)):
            db.add(User(email=ADMIN_EMAIL.lower(), full_name="Administrateur", role="admin", hashed_password=hash_password(ADMIN_PASSWORD)))
            db.commit()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Dossiers Allemagne", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

for r in (auth, users, intakes, schools, students, templates, documents, dashboard):
    app.include_router(r.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
