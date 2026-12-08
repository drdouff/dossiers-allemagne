import io
import os
import tempfile

import pytest

_tmp = tempfile.mkdtemp()
os.environ["DATA_DIR"] = _tmp
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"

from fastapi.testclient import TestClient  # noqa: E402
from reportlab.lib.pagesizes import A4  # noqa: E402
from reportlab.pdfgen import canvas  # noqa: E402

from app.main import app  # noqa: E402


def make_acroform_pdf() -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.drawString(50, 800, "Antrag auf Visum")
    form = c.acroForm
    form.textfield(name="Familienname", x=150, y=750, width=200, height=18)
    form.textfield(name="Vorname", x=150, y=720, width=200, height=18)
    form.textfield(name="Geburtsdatum", x=150, y=690, width=200, height=18)
    form.textfield(name="Reisepass Nr", x=150, y=660, width=200, height=18)
    form.textfield(name="Bemerkung", x=150, y=630, width=200, height=18)
    form.checkbox(name="Einverstanden", x=150, y=600, size=14)
    c.showPage()
    c.save()
    return buf.getvalue()


def make_flat_pdf() -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.drawString(50, 800, "Formulaire papier - Nom : ____________")
    c.showPage()
    c.drawString(50, 800, "Page 2")
    c.showPage()
    c.save()
    return buf.getvalue()


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        r = c.post("/api/auth/login", data={"username": "admin@example.com", "password": "admin123"})
        assert r.status_code == 200, r.text
        c.headers["Authorization"] = f"Bearer {r.json()['access_token']}"
        yield c
