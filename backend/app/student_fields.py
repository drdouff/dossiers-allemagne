"""Catalogue of data (student, school, employers) that template fields can be mapped to."""
import re
import unicodedata
from datetime import date

from .config import DATE_FORMAT
from .models import Employer, School, Student

STUDENT_FIELDS: list[dict] = [
    {"key": "last_name", "label": "Nom", "group": "Identité"},
    {"key": "first_name", "label": "Prénom(s)", "group": "Identité"},
    {"key": "full_name", "label": "Nom complet (Nom Prénom)", "group": "Identité"},
    {"key": "full_name_comma", "label": "Nom, Prénom", "group": "Identité"},
    {"key": "first_last_name", "label": "Prénom Nom", "group": "Identité"},
    {"key": "gender", "label": "Sexe", "group": "Identité"},
    {"key": "birth_date", "label": "Date de naissance", "group": "Identité", "type": "date"},
    {"key": "birth_place", "label": "Lieu de naissance", "group": "Identité"},
    {"key": "birth_date_place", "label": "Date et lieu de naissance", "group": "Identité"},
    {"key": "birth_country", "label": "Pays de naissance", "group": "Identité"},
    {"key": "nationality", "label": "Nationalité", "group": "Identité"},
    {"key": "marital_status", "label": "Situation matrimoniale", "group": "Identité"},
    {"key": "children_count", "label": "Nombre d'enfants", "group": "Identité"},
    {"key": "email", "label": "Email", "group": "Contact"},
    {"key": "phone", "label": "Téléphone", "group": "Contact"},
    {"key": "address", "label": "Adresse", "group": "Contact"},
    {"key": "postal_code", "label": "Code postal", "group": "Contact"},
    {"key": "city", "label": "Ville", "group": "Contact"},
    {"key": "country", "label": "Pays de résidence", "group": "Contact"},
    {"key": "address_full", "label": "Adresse complète (rue, CP, ville, pays)", "group": "Contact"},
    {"key": "postal_city", "label": "Code postal + ville", "group": "Contact"},
    {"key": "city_today", "label": "Ville de l'étudiant, date du jour", "group": "Contact"},
    {"key": "name_address", "label": "Nom + adresse complète", "group": "Contact"},
    {"key": "father_name", "label": "Nom du père", "group": "Famille"},
    {"key": "mother_name", "label": "Nom de la mère", "group": "Famille"},
    {"key": "emergency_contact_name", "label": "Contact d'urgence", "group": "Famille"},
    {"key": "emergency_contact_phone", "label": "Tél. contact d'urgence", "group": "Famille"},
    {"key": "passport_number", "label": "N° de passeport", "group": "Passeport"},
    {"key": "passport_issue_date", "label": "Date de délivrance passeport", "group": "Passeport", "type": "date"},
    {"key": "passport_expiry_date", "label": "Date d'expiration passeport", "group": "Passeport", "type": "date"},
    {"key": "passport_issue_place", "label": "Lieu de délivrance passeport", "group": "Passeport"},
    {"key": "diploma", "label": "Diplôme", "group": "Formation"},
    {"key": "diploma_year", "label": "Année du diplôme", "group": "Formation"},
    {"key": "school", "label": "Établissement d'origine", "group": "Formation"},
    {"key": "profession", "label": "Profession", "group": "Formation"},
    {"key": "german_level", "label": "Niveau d'allemand", "group": "Allemand"},
    {"key": "german_certificate_date", "label": "Date certificat d'allemand", "group": "Allemand", "type": "date"},
    {"key": "german_certificate_institute", "label": "Institut certificat d'allemand", "group": "Allemand"},
    {"key": "host_institution", "label": "Établissement d'accueil", "group": "Parcours"},
    {"key": "host_city", "label": "Ville d'accueil", "group": "Parcours"},
    {"key": "training_start_date", "label": "Début de formation", "group": "Parcours", "type": "date"},
    {"key": "departure_date", "label": "Date de départ", "group": "Parcours", "type": "date"},
    {"key": "visa_appointment_date", "label": "RDV visa", "group": "Parcours", "type": "date"},
    {"key": "intake_name", "label": "Rentrée", "group": "Parcours"},
    {"key": "today", "label": "Date du jour", "group": "Divers", "type": "date"},
]
STUDENT_FIELD_KEYS = {f["key"] for f in STUDENT_FIELDS}

_SCHOOL_GROUP = "École / Employeur (Arbeitgeber)"
SCHOOL_FIELDS: list[dict] = [
    {"key": "school.name", "label": "École : nom"},
    {"key": "school.legal_name", "label": "École : nom de l'entreprise (raison sociale)"},
    {"key": "school.street", "label": "École : rue, n°"},
    {"key": "school.postal_code", "label": "École : code postal"},
    {"key": "school.city", "label": "École : ville"},
    {"key": "school.country", "label": "École : pays"},
    {"key": "school.address_full", "label": "École : adresse complète (rue, CP, ville)"},
    {"key": "school.postal_city", "label": "École : code postal + ville"},
    {"key": "school.name_address", "label": "École : nom + adresse"},
    {"key": "school.establishment", "label": "École : établissement (Betriebsstätte)"},
    {"key": "school.phone", "label": "École : téléphone"},
    {"key": "school.email", "label": "École : email"},
    {"key": "school.director_full_name", "label": "Directeur : Nom, Prénom"},
    {"key": "school.director_first_last_name", "label": "Directeur : titre Prénom Nom"},
    {"key": "school.director_phone", "label": "Directeur : téléphone"},
    {"key": "school.director_email", "label": "Directeur : email"},
    {"key": "school.city_today", "label": "Ville de l'école, date du jour"},
]
for _f in SCHOOL_FIELDS:
    _f["group"] = _SCHOOL_GROUP

_EMPLOYER_ATTRS: list[tuple[str, str]] = [
    ("full_name", "Nom, Prénom"),
    ("first_last_name", "titre Prénom Nom"),
    ("last_name", "Nom"),
    ("first_name", "Prénom"),
    ("position", "fonction"),
    ("company_name", "nom de l'entreprise"),
    ("birth_date", "date de naissance"),
    ("birth_place", "lieu de naissance"),
    ("birth_date_place", "date et lieu de naissance"),
    ("street", "rue, n°"),
    ("address_full", "adresse complète (rue, CP, ville, pays)"),
    ("postal_city", "code postal + ville"),
    ("phone", "téléphone"),
    ("work_phone", "téléphone professionnel"),
    ("email", "email"),
    ("work_email", "email professionnel"),
]
EMPLOYER_SLOTS = (1, 2)
EMPLOYER_FIELDS: list[dict] = [
    {"key": f"employer{n}.{attr}", "label": f"Employeur {n} : {label}", "group": f"Employeur {n}"}
    for n in EMPLOYER_SLOTS
    for attr, label in _EMPLOYER_ATTRS
]

ALL_FIELDS: list[dict] = STUDENT_FIELDS + SCHOOL_FIELDS + EMPLOYER_FIELDS
ALL_FIELD_KEYS = {f["key"] for f in ALL_FIELDS}

GENDER_LABELS = {"M": "Masculin", "F": "Féminin"}


def _fmt(value) -> str:
    if value is None:
        return ""
    if isinstance(value, date):
        return value.strftime(DATE_FORMAT)
    return str(value)


def _join(*parts, sep: str = ", ") -> str:
    return sep.join(p.strip() for p in parts if p and str(p).strip())


def _address(obj) -> str:
    return _join(obj.street if hasattr(obj, "street") else obj.address, _join(obj.postal_code, obj.city, sep=" "), obj.country)


def _date_place(obj) -> str:
    return _join(_fmt(obj.birth_date), obj.birth_place, sep=" in ") if obj.birth_date else (obj.birth_place or "")


def school_value(school: School | None, key: str) -> str:
    if school is None:
        return ""
    if key == "address_full":
        return _join(school.street, _join(school.postal_code, school.city, sep=" "))
    if key == "name_address":
        return _join(school.legal_name or school.name, school.street, _join(school.postal_code, school.city, sep=" "))
    if key == "postal_city":
        return _join(school.postal_code, school.city, sep=" ")
    if key == "director_full_name":
        return _join(school.director_last_name, school.director_first_name)
    if key == "director_first_last_name":
        return _join(school.director_title, school.director_first_name, school.director_last_name, sep=" ")
    if key == "city_today":
        return _join(school.city, _fmt(date.today()))
    if key == "legal_name":
        return school.legal_name or school.name
    return _fmt(getattr(school, key, None))


def employer_value(employer: Employer | None, key: str) -> str:
    if employer is None:
        return ""
    if key == "full_name":
        return _join(employer.last_name, employer.first_name)
    if key == "first_last_name":
        return _join(employer.title, employer.first_name, employer.last_name, sep=" ")
    if key == "birth_date_place":
        return _date_place(employer)
    if key == "address_full":
        return _address(employer)
    if key == "postal_city":
        return _join(employer.postal_code, employer.city, sep=" ")
    return _fmt(getattr(employer, key, None))


def resolve_value(student: Student, key: str, employers: dict[int, Employer | None] | None = None) -> str:
    """Value for any catalogue key; `employers` maps slot number (1, 2) to the employer chosen for the document."""
    if key.startswith("school."):
        return school_value(student.host_school, key.split(".", 1)[1])
    if key.startswith("employer") and "." in key:
        slot, attr = key.split(".", 1)
        n = int(slot.removeprefix("employer") or 0)
        return employer_value((employers or {}).get(n), attr)
    return student_value(student, key)


def student_value(student: Student, key: str) -> str:
    if key == "full_name":
        return f"{student.last_name} {student.first_name}".strip()
    if key == "full_name_comma":
        return _join(student.last_name, student.first_name)
    if key == "first_last_name":
        return _join(student.first_name, student.last_name, sep=" ")
    if key == "birth_date_place":
        return _date_place(student)
    if key == "address_full":
        return _address(student)
    if key == "postal_city":
        return _join(student.postal_code, student.city, sep=" ")
    if key == "city_today":
        return _join(student.city, _fmt(date.today()))
    if key == "name_address":
        return _join(f"{student.first_name} {student.last_name}", _address(student))
    if key == "intake_name":
        return student.intake.name if student.intake else ""
    if key == "today":
        return _fmt(date.today())
    if key == "gender":
        return GENDER_LABELS.get(student.gender or "", student.gender or "")
    if key not in STUDENT_FIELD_KEYS:
        return ""
    return _fmt(getattr(student, key, None))


def _normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


# Ordered: first match wins. Patterns cover French, German and English field names.
_GUESS_RULES: list[tuple[str, str]] = [
    (r"(geburtsdatum|date (de )?naissance|birth ?date|date of birth|dob|naissance date)", "birth_date"),
    (r"(geburtsort|lieu (de )?naissance|place of birth|birth ?place)", "birth_place"),
    (r"(geburtsland|pays (de )?naissance|country of birth)", "birth_country"),
    (r"(staatsangehorigkeit|nationalit)", "nationality"),
    (r"(familienstand|situation (matrimoniale|familiale)|marital)", "marital_status"),
    (r"(reisepass ?nr|passnummer|pass nr|passport (no|number|nr)|numero (de )?passeport|n passeport)", "passport_number"),
    (r"(ausstellungsdatum|date (de )?delivrance|date of issue|issue date)", "passport_issue_date"),
    (r"(gultig bis|ablaufdatum|date (d )?expiration|expiry|valid until)", "passport_expiry_date"),
    (r"(ausgestellt (in|von)|lieu (de )?delivrance|place of issue|issued by)", "passport_issue_place"),
    (r"(vorname|prenom|first ?name|given ?name)", "first_name"),
    (r"(familienname|nachname|^nom$|^nom |last ?name|surname|family ?name)", "last_name"),
    (r"(geschlecht|^sexe|gender|^sex$)", "gender"),
    (r"(e ?mail|courriel)", "email"),
    (r"(telefon|telephone|phone|handy|mobile)", "phone"),
    (r"(postleitzahl|plz|code postal|postal ?code|zip)", "postal_code"),
    (r"(wohnort|^ort$|^ville|city|town)", "city"),
    (r"(strasse|anschrift|adresse|address)", "address"),
    (r"(^land$|pays|country)", "country"),
    (r"(vater|pere|father)", "father_name"),
    (r"(mutter|mere|mother)", "mother_name"),
    (r"(beruf|profession|occupation)", "profession"),
    (r"(datum|^date$)", "today"),
    (r"(^name$|^nom complet|full ?name)", "full_name"),
]


def guess_mapping(field_name: str) -> str | None:
    norm = _normalize(field_name)
    if not norm:
        return None
    for pattern, key in _GUESS_RULES:
        if re.search(pattern, norm):
            return key
    return None
