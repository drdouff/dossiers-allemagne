import io

from pypdf import PdfReader

from .conftest import make_flat_pdf


def _pdf_text(data: bytes) -> str:
    return "\n".join(p.extract_text() or "" for p in PdfReader(io.BytesIO(data)).pages)


def test_schools_and_two_employers(client):
    school = client.post(
        "/api/schools",
        json={
            "name": "Pflegeschule Köln",
            "legal_name": "Klinikum Köln gGmbH",
            "street": "Hauptstr. 1",
            "postal_code": "50667",
            "city": "Köln",
            "director_title": "Dr.",
            "director_last_name": "Becker",
            "director_first_name": "Anna",
        },
    ).json()
    sid = school["id"]
    e1 = client.post(f"/api/schools/{sid}/employers", json={"last_name": "Schmidt", "first_name": "Jonas", "position": "Personalleitung", "work_phone": "+49 221 123"})
    assert e1.status_code == 201, e1.text
    e2 = client.post(f"/api/schools/{sid}/employers", json={"last_name": "Weber", "first_name": "Lena", "birth_date": "1980-05-02", "birth_place": "Bonn"}).json()
    other = client.post("/api/schools", json={"name": "Autre école"}).json()
    e_other = client.post(f"/api/schools/{other['id']}/employers", json={"last_name": "X", "first_name": "Y"}).json()

    tpl = client.post("/api/templates", files={"file": ("u.pdf", make_flat_pdf(), "application/pdf")}, data={"name": "Untervollmacht"}).json()
    tid = tpl["id"]
    zones = {
        "arbeitgeber": "school.name_address",
        "vertretung": "employer1.full_name",
        "dritte": "employer2.full_name",
        "geburt": "employer2.birth_date_place",
        "fachkraft": "full_name_comma",
        "ort": "school.city_today",
    }
    for i, (name, mapping) in enumerate(zones.items()):
        r = client.post(f"/api/templates/{tid}/fields", json={"name": name, "page": 0, "x": 50, "y": 100 + 30 * i, "width": 400, "height": 14, "mapping": mapping})
        assert r.status_code == 201, r.text
    fields = {f["key"]: f for f in client.get("/api/templates/student-fields").json()}
    assert fields["employer2.full_name"]["group"] == "Employeur 2"

    intake = client.post("/api/intakes", json={"name": "Rentrée écoles", "year": 2027, "template_ids": [tid], "school_ids": [sid]}).json()
    assert [s["name"] for s in intake["schools"]] == ["Pflegeschule Köln"]
    student = client.post("/api/students", json={"intake_id": intake["id"], "school_id": sid, "last_name": "Mbarga", "first_name": "Paul"}).json()
    assert student["school_name"] == "Pflegeschule Köln"

    doc = client.get(f"/api/students/{student['id']}/documents").json()[0]
    assert (doc["employer1_id"], doc["employer2_id"]) == (e1.json()["id"], e2["id"])
    detail = client.get(f"/api/documents/{doc['id']}").json()
    assert detail["uses_employers"] == [1, 2]
    assert len(detail["employers"]) == 2
    values = {f["name"]: f["value"] for f in detail["fields"]}
    assert values["arbeitgeber"] == "Klinikum Köln gGmbH, Hauptstr. 1, 50667 Köln"
    assert values["vertretung"] == "Schmidt, Jonas"
    assert values["dritte"] == "Weber, Lena"
    assert values["geburt"] == "02.05.1980 in Bonn"
    assert values["fachkraft"] == "Mbarga, Paul"
    assert values["ort"].startswith("Köln, ")

    text = _pdf_text(client.get(f"/api/documents/{doc['id']}/pdf").content)
    assert "Schmidt, Jonas" in text and "Weber, Lena" in text

    # Swap employers on the document; refuse an employer from another school
    r = client.put(f"/api/documents/{doc['id']}", json={"employer1_id": e2["id"], "employer2_id": None})
    values = {f["name"]: f["value"] for f in r.json()["fields"]}
    assert (values["vertretung"], values["dritte"]) == ("Weber, Lena", "")
    assert client.put(f"/api/documents/{doc['id']}", json={"employer1_id": e_other["id"]}).status_code == 400

    # Deleting an employer falls back to the remaining one
    assert client.delete(f"/api/schools/{sid}/employers/{e2['id']}").status_code == 204
    d = client.get(f"/api/documents/{doc['id']}").json()
    assert d["employer1_id"] == e1.json()["id"]

    # Changing the student's school re-assigns employers
    upd = {**student, "school_id": other["id"]}
    assert client.put(f"/api/students/{student['id']}", json=upd).status_code == 200
    d = client.get(f"/api/documents/{doc['id']}").json()
    assert (d["employer1_id"], d["employer2_id"]) == (e_other["id"], None)

    schools = {s["name"]: s for s in client.get("/api/schools").json()}
    assert schools["Autre école"]["student_count"] == 1
    assert schools["Pflegeschule Köln"]["intakes"] == ["Rentrée écoles"]
    assert client.get("/api/dashboard").json()["schools"] >= 2
