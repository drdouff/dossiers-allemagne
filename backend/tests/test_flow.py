import io
import zipfile
from datetime import date, timedelta

from pypdf import PdfReader

from .conftest import make_acroform_pdf, make_flat_pdf


def test_requires_auth(client):
    r = client.get("/api/intakes", headers={"Authorization": ""})
    assert r.status_code == 401


def test_full_flow(client):
    # Templates
    r = client.post("/api/templates", files={"file": ("visa.pdf", make_acroform_pdf(), "application/pdf")}, data={"name": "Demande de visa"})
    assert r.status_code == 201, r.text
    visa = r.json()
    assert visa["kind"] == "acroform"
    fields = {f["name"]: f for f in visa["fields"]}
    assert fields["Familienname"]["mapping"] == "last_name"
    assert fields["Vorname"]["mapping"] == "first_name"
    assert fields["Geburtsdatum"]["mapping"] == "birth_date"
    assert fields["Reisepass Nr"]["mapping"] == "passport_number"
    assert fields["Einverstanden"]["field_type"] == "checkbox"

    r = client.post("/api/templates", files={"file": ("flat.pdf", make_flat_pdf(), "application/pdf")}, data={"name": "Formulaire plat"})
    flat = r.json()
    assert flat["kind"] == "flat" and flat["page_count"] == 2
    r = client.post(f"/api/templates/{flat['id']}/fields", json={"name": "nom", "page": 0, "x": 130, "y": 30, "width": 150, "height": 16, "mapping": "full_name"})
    assert r.status_code == 201, r.text
    zone = r.json()
    r = client.post(f"/api/templates/{flat['id']}/fields", json={"name": "sig", "page": 1, "x": 50, "y": 100, "width": 150, "height": 16})
    assert r.status_code == 201
    assert client.get(f"/api/templates/{flat['id']}").json()["kind"] == "flat"
    assert client.get(f"/api/templates/{flat['id']}/pages/0.png").headers["content-type"] == "image/png"
    assert client.post(f"/api/templates/{flat['id']}/fields", json={"name": "x", "mapping": "nope"}).status_code == 400

    # Intake with templates
    r = client.post("/api/intakes", json={"name": "Rentrée Avril 2027", "year": 2027, "template_ids": [visa["id"], flat["id"]]})
    assert r.status_code == 201, r.text
    intake = r.json()

    # Student auto-gets intake documents
    r = client.post("/api/students", json={
        "intake_id": intake["id"], "last_name": "Mbarga", "first_name": "Aïcha", "birth_date": "2000-05-14",
        "passport_number": "AB123456", "passport_expiry_date": (date.today() + timedelta(days=30)).isoformat(),
        "german_level": "B1",
    })
    assert r.status_code == 201, r.text
    student = r.json()
    assert student["documents_total"] == 2

    docs = client.get(f"/api/students/{student['id']}/documents").json()
    visa_doc = next(d for d in docs if d["template_id"] == visa["id"])
    flat_doc = next(d for d in docs if d["template_id"] == flat["id"])

    detail = client.get(f"/api/documents/{visa_doc['id']}").json()
    values = {f["name"]: f["value"] for f in detail["fields"]}
    assert values["Familienname"] == "Mbarga"
    assert values["Geburtsdatum"] == "14.05.2000"

    # Override values and status
    remark = next(f for f in detail["fields"] if f["name"] == "Bemerkung")
    check = next(f for f in detail["fields"] if f["name"] == "Einverstanden")
    r = client.put(f"/api/documents/{visa_doc['id']}", json={"values": {str(remark["field_id"]): "Pflege", str(check["field_id"]): "true"}})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "rempli"

    pdf = client.get(f"/api/documents/{visa_doc['id']}/pdf").content
    form_values = {k: v.get("/V") for k, v in PdfReader(io.BytesIO(pdf)).get_fields().items()}
    assert form_values["Familienname"] == "Mbarga"
    assert form_values["Vorname"] == "Aïcha"
    assert form_values["Bemerkung"] == "Pflege"
    assert form_values["Einverstanden"] == "/Yes"

    pdf = client.get(f"/api/documents/{flat_doc['id']}/pdf").content
    text = PdfReader(io.BytesIO(pdf)).pages[0].extract_text()
    assert "Mbarga Aïcha" in text

    # Edit student propagates to documents
    body = {k: v for k, v in student.items() if k in client.app.openapi()["components"]["schemas"]["StudentUpdate"]["properties"]}
    body["last_name"] = "Mbarga-Essomba"
    r = client.put(f"/api/students/{student['id']}", json=body)
    assert r.status_code == 200, r.text
    detail = client.get(f"/api/documents/{visa_doc['id']}").json()
    assert next(f for f in detail["fields"] if f["name"] == "Familienname")["value"] == "Mbarga-Essomba"

    # Attachments + deadlines + zip
    r = client.post(f"/api/students/{student['id']}/attachments", files={"file": ("passeport.jpg", b"fakeimg", "image/jpeg")}, data={"category": "passeport"})
    assert r.status_code == 201, r.text
    r = client.post(f"/api/students/{student['id']}/deadlines", json={"title": "RDV ambassade", "due_date": (date.today() + timedelta(days=3)).isoformat()})
    assert r.status_code == 201
    z = zipfile.ZipFile(io.BytesIO(client.get(f"/api/students/{student['id']}/dossier.zip").content))
    names = z.namelist()
    assert any(n.startswith("documents/") for n in names) and "pieces/passeport/passeport.jpg" in names

    # Dashboard / alerts / exports / history
    dash = client.get("/api/dashboard").json()
    kinds = {a["kind"] for a in dash["alerts"]}
    assert {"passeport", "echeance"} <= kinds
    assert dash["documents_by_status"]["rempli"] == 1
    assert client.get(f"/api/intakes/{intake['id']}/export.xlsx").status_code == 200
    assert client.get("/api/students/export.xlsx?q=mbarga").status_code == 200
    assert len(client.get(f"/api/students/{student['id']}/history").json()) >= 4
    intakes = client.get("/api/intakes").json()
    assert intakes[0]["student_count"] == 1 and intakes[0]["documents_done"] == 1

    # Search
    assert len(client.get("/api/students?q=AB1234").json()) == 1
    assert client.get("/api/students?q=zzz").json() == []

    # Adding a template to the intake later creates the document for existing students
    r = client.post("/api/templates", files={"file": ("x.pdf", make_flat_pdf(), "application/pdf")}, data={"name": "Contrat"})
    contrat = r.json()
    client.put(f"/api/intakes/{intake['id']}", json={"template_ids": [visa["id"], flat["id"], contrat["id"]]})
    assert len(client.get(f"/api/students/{student['id']}/documents").json()) == 3


def test_users_admin(client):
    r = client.post("/api/users", json={"email": "agent@example.com", "full_name": "Agent", "password": "secret1"})
    assert r.status_code == 201, r.text
    from fastapi.testclient import TestClient

    other = TestClient(client.app)
    tok = other.post("/api/auth/login", data={"username": "agent@example.com", "password": "secret1"}).json()["access_token"]
    other.headers["Authorization"] = f"Bearer {tok}"
    assert other.get("/api/users").status_code == 403
    assert other.get("/api/intakes").status_code == 200
