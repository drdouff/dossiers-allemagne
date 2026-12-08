"""PDF analysis, rendering and filling.

Coordinates exposed to the rest of the app are in PDF points with the origin at the
top-left corner of the page (as displayed), which makes them easy to use in the UI.
"""
import io
from dataclasses import dataclass, field

import pypdfium2 as pdfium
from pypdf import PdfReader, PdfWriter, Transformation
from pypdf.generic import BooleanObject, NameObject
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

TRUTHY = {"1", "true", "oui", "yes", "x", "on", "ja", "/yes", "/on"}
_RADIO_FLAG = 1 << 15
_PUSHBUTTON_FLAG = 1 << 16
_MULTILINE_FLAG = 1 << 12


@dataclass
class DetectedField:
    name: str
    field_type: str
    page: int
    x: float
    y: float
    width: float
    height: float
    options: list[str] = field(default_factory=list)


@dataclass
class PdfInfo:
    page_count: int
    page_sizes: list[dict]
    fields: list[DetectedField]

    @property
    def kind(self) -> str:
        return "acroform" if self.fields else "flat"


def _inherited(annot, key):
    node = annot
    while node is not None:
        if key in node:
            return node[key]
        parent = node.get("/Parent")
        node = parent.get_object() if parent is not None else None
    return None


def _qualified_name(annot) -> str:
    parts = []
    node = annot
    while node is not None:
        if "/T" in node:
            parts.append(str(node["/T"]))
        parent = node.get("/Parent")
        node = parent.get_object() if parent is not None else None
    return ".".join(reversed(parts))


def _on_states(annot) -> list[str]:
    ap = annot.get("/AP")
    if ap is None:
        return []
    normal = ap.get_object().get("/N")
    if normal is None or not hasattr(normal.get_object(), "keys"):
        return []
    return [str(k) for k in normal.get_object().keys() if str(k) != "/Off"]


def analyze_pdf(data: bytes) -> PdfInfo:
    reader = PdfReader(io.BytesIO(data))
    page_sizes = []
    detected: dict[str, DetectedField] = {}
    for page_index, page in enumerate(reader.pages):
        box = page.mediabox
        llx, ury = float(box.left), float(box.top)
        page_sizes.append({"width": float(box.width), "height": float(box.height)})
        for ref in page.get("/Annots") or []:
            annot = ref.get_object()
            if annot.get("/Subtype") != "/Widget":
                continue
            name = _qualified_name(annot)
            if not name:
                continue
            ft = _inherited(annot, "/FT")
            flags = int(_inherited(annot, "/Ff") or 0)
            if ft == "/Btn":
                if flags & _PUSHBUTTON_FLAG:
                    continue
                ftype = "radio" if flags & _RADIO_FLAG else "checkbox"
            elif ft == "/Ch":
                ftype = "choice"
            elif ft == "/Sig":
                continue
            else:
                ftype = "multiline" if flags & _MULTILINE_FLAG else "text"
            rect = [float(v) for v in annot.get("/Rect", [0, 0, 0, 0])]
            x1, y1, x2, y2 = min(rect[0], rect[2]), min(rect[1], rect[3]), max(rect[0], rect[2]), max(rect[1], rect[3])
            options: list[str] = []
            if ftype in ("checkbox", "radio"):
                options = _on_states(annot)
            elif ftype == "choice":
                for opt in _inherited(annot, "/Opt") or []:
                    opt = opt.get_object() if hasattr(opt, "get_object") else opt
                    options.append(str(opt[-1] if isinstance(opt, list) else opt))
            if name in detected:
                existing = detected[name]
                for o in options:
                    if o not in existing.options:
                        existing.options.append(o)
                continue
            detected[name] = DetectedField(
                name=name,
                field_type=ftype,
                page=page_index,
                x=round(x1 - llx, 2),
                y=round(ury - y2, 2),
                width=round(x2 - x1, 2),
                height=round(y2 - y1, 2),
                options=options,
            )
    return PdfInfo(page_count=len(reader.pages), page_sizes=page_sizes, fields=list(detected.values()))


def render_page(data: bytes, page_index: int, scale: float = 1.5) -> bytes:
    pdf = pdfium.PdfDocument(data)
    try:
        pdf.init_forms()
        if page_index < 0 or page_index >= len(pdf):
            raise IndexError("page out of range")
        image = pdf[page_index].render(scale=scale, may_draw_forms=True).to_pil()
        out = io.BytesIO()
        image.save(out, format="PNG")
        return out.getvalue()
    finally:
        pdf.close()


@dataclass
class FillField:
    name: str
    source: str
    field_type: str
    page: int
    x: float
    y: float
    width: float
    height: float
    font_size: float
    options: list[str]
    value: str


def _is_truthy(value: str) -> bool:
    return (value or "").strip().lower() in TRUTHY


def _acroform_value(f: FillField) -> str | None:
    if f.field_type == "checkbox":
        on = f.options[0] if f.options else "/Yes"
        return on if _is_truthy(f.value) else "/Off"
    if f.field_type == "radio":
        if not f.value:
            return None
        wanted = f.value if f.value.startswith("/") else f"/{f.value}"
        return wanted if wanted in f.options else None
    return f.value or ""


def _draw_overlay(c: canvas.Canvas, f: FillField, page_height: float) -> None:
    if f.field_type in ("checkbox", "radio"):
        if not _is_truthy(f.value):
            return
        size = min(f.width, f.height, max(f.font_size, 8))
        c.setFont("Helvetica-Bold", size)
        c.drawCentredString(f.x + f.width / 2, page_height - f.y - f.height / 2 - size * 0.35, "X")
        return
    text = f.value or ""
    if not text:
        return
    c.setFont("Helvetica", f.font_size)
    if f.field_type == "multiline":
        lines = simpleSplit(text, "Helvetica", f.font_size, max(f.width, 10))
        line_height = f.font_size * 1.2
        baseline = page_height - f.y - f.font_size
        for line in lines:
            if baseline < page_height - f.y - f.height - 0.5:
                break
            c.drawString(f.x + 1, baseline, line)
            baseline -= line_height
        return
    size = f.font_size
    while size > 5 and stringWidth(text, "Helvetica", size) > f.width - 2:
        size -= 0.5
    c.setFont("Helvetica", size)
    c.drawString(f.x + 1, page_height - f.y - f.height / 2 - size * 0.35, text)


def fill_pdf(data: bytes, fields: list[FillField]) -> bytes:
    reader = PdfReader(io.BytesIO(data))
    writer = PdfWriter(clone_from=reader)

    acro_values: dict[str, str] = {}
    for f in fields:
        if f.source == "acroform":
            v = _acroform_value(f)
            if v is not None:
                acro_values[f.name] = v
    if acro_values and "/AcroForm" in writer._root_object:
        writer.update_page_form_field_values(None, acro_values, auto_regenerate=False)
        writer._root_object["/AcroForm"][NameObject("/NeedAppearances")] = BooleanObject(True)

    by_page: dict[int, list[FillField]] = {}
    for f in fields:
        if f.source == "overlay":
            by_page.setdefault(f.page, []).append(f)

    for page_index, page_fields in by_page.items():
        if page_index >= len(writer.pages):
            continue
        page = writer.pages[page_index]
        box = page.mediabox
        width, height = float(box.width), float(box.height)
        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=(width, height))
        for f in page_fields:
            _draw_overlay(c, f, height)
        c.showPage()
        c.save()
        overlay = PdfReader(io.BytesIO(buf.getvalue())).pages[0]
        if float(box.left) or float(box.bottom):
            page.merge_transformed_page(overlay, Transformation().translate(float(box.left), float(box.bottom)))
        else:
            page.merge_page(overlay)

    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()
