import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("DATA_DIR", BASE_DIR / "data"))
TEMPLATES_DIR = DATA_DIR / "templates"
ATTACHMENTS_DIR = DATA_DIR / "attachments"
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DATA_DIR / 'app.db'}")



def _secret_key() -> str:
    if key := os.getenv("SECRET_KEY"):
        return key
    path = DATA_DIR / ".secret_key"
    if not path.exists():
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(f".secret_key.{os.getpid()}")
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as f:
            f.write(secrets.token_urlsafe(48))
        try:
            os.link(tmp, path)
        except FileExistsError:
            pass
        finally:
            tmp.unlink()
    return path.read_text().strip()


SECRET_KEY = _secret_key()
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
