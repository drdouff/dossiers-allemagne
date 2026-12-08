import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("DATA_DIR", BASE_DIR / "data"))
TEMPLATES_DIR = DATA_DIR / "templates"
ATTACHMENTS_DIR = DATA_DIR / "attachments"
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DATA_DIR / 'app.db'}")

SECRET_KEY = os.getenv("SECRET_KEY", "change-me-in-production")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "720"))

ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@example.com")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "admin123")

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:4200").split(",")

DATE_FORMAT = os.getenv("PDF_DATE_FORMAT", "%d.%m.%Y")
PASSPORT_ALERT_DAYS = int(os.getenv("PASSPORT_ALERT_DAYS", "180"))
DEADLINE_ALERT_DAYS = int(os.getenv("DEADLINE_ALERT_DAYS", "14"))


def ensure_dirs() -> None:
    for d in (DATA_DIR, TEMPLATES_DIR, ATTACHMENTS_DIR):
        d.mkdir(parents=True, exist_ok=True)
