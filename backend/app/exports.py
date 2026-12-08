import io
import re


from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill

from .models import Student
from .student_fields import STUDENT_FIELDS, student_value

_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe_cell(value):
    if isinstance(value, str) and value.startswith(_FORMULA_PREFIXES):
        return "'" + value
    return value


_EXCLUDED = {"today", "full_name", "full_name_comma", "first_last_name", "birth_date_place", "address_full", "name_address", "postal_city", "city_today"}


def students_workbook(students: list[Student], title: str = "Étudiants") -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = re.sub(r"[\\/*?:\[\]]", "-", title or "")[:31] or "Etudiants"
    columns = [f for f in STUDENT_FIELDS if f["key"] not in _EXCLUDED]
    headers = [c["label"] for c in columns] + ["École / employeur", "Statut reconnaissance", "Statut visa", "Documents remplis"]
    ws.append(headers)
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="1F4E79")
    for s in sorted(students, key=lambda s: (s.last_name.lower(), s.first_name.lower())):
        done = sum(1 for d in s.documents if d.status in ("rempli", "valide", "envoye"))
        row = [student_value(s, c["key"]) for c in columns] + [
            s.host_school.name if s.host_school else "",
            s.recognition_status,
            s.visa_status,
            f"{done}/{len(s.documents)}",
        ]
        ws.append([_safe_cell(v) for v in row])
    for col in ws.columns:
        width = max(len(str(c.value or "")) for c in col)
        ws.column_dimensions[col[0].column_letter].width = min(max(width + 2, 10), 40)
    ws.freeze_panes = "C2"
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


