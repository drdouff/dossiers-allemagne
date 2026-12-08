"""Catalogue of student attributes that template fields can be mapped to."""
import re
import unicodedata
from datetime import date

from .config import DATE_FORMAT
from .models import Student

STUDENT_FIELDS: list[dict] = [
    {"key": "last_name", "label": "Nom", "group": "Identité"},
    {"key": "first_name", "label": "Prénom(s)", "group": "Identité"},
    {"key": "full_name", "label": "Nom complet (Nom Prénom)", "group": "Identité"},
    {"key": "gender", "label": "Sexe", "group": "Identité"},
    {"key": "birth_date", "label": "Date de naissance", "group": "Identité", "type": "date"},
    {"key": "birth_place", "label": "Lieu de naissance", "group": "Identité"},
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
    {"key": "school", "label": "Établissement", "group": "Formation"},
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

GENDER_LABELS = {"M": "Masculin", "F": "Féminin"}


def _fmt(value) -> str:
    if value is None:
        return ""
    if isinstance(value, date):
        return value.strftime(DATE_FORMAT)
    return str(value)


def student_value(student: Student, key: str) -> str:
    if key == "full_name":
        return f"{student.last_name} {student.first_name}".strip()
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
