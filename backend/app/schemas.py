from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Role = Literal["admin", "agent"]
IntakeStatus = Literal["ouverte", "cloturee"]
DocStatus = Literal["a_remplir", "rempli", "valide", "envoye"]
GermanLevel = Literal["A1", "A2", "B1", "B2", "C1", "C2"]
RecognitionStatus = Literal["non_commencee", "en_cours", "deficit", "obtenue", "refusee"]
VisaStatus = Literal["non_commence", "rdv_pris", "depose", "accorde", "refuse"]
FieldType = Literal["text", "multiline", "checkbox", "radio", "choice"]


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Auth / users ---
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserOut(ORM):
    id: int
    email: str
    full_name: str
    role: Role
    is_active: bool
    created_at: datetime


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1)
    password: str = Field(min_length=6)
    role: Role = "agent"


class UserUpdate(BaseModel):
    full_name: str | None = None
    role: Role | None = None
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=6)


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6)


# --- Intakes ---
class IntakeBase(BaseModel):
    name: str = Field(min_length=1)
    year: int
    start_date: date | None = None
    description: str | None = None
    status: IntakeStatus = "ouverte"


class IntakeCreate(IntakeBase):
    template_ids: list[int] = []
    school_ids: list[int] = []


class IntakeUpdate(BaseModel):
    name: str | None = None
    year: int | None = None
    start_date: date | None = None
    description: str | None = None
    status: IntakeStatus | None = None
    template_ids: list[int] | None = None
    school_ids: list[int] | None = None


class TemplateBrief(ORM):
    id: int
    name: str


class SchoolBrief(ORM):
    id: int
    name: str
    city: str | None = None


class IntakeOut(IntakeBase, ORM):
    id: int
    created_at: datetime
    templates: list[TemplateBrief] = []
    schools: list[SchoolBrief] = []
    student_count: int = 0
    documents_total: int = 0
    documents_done: int = 0


# --- Schools / employers ---
class EmployerBase(BaseModel):
    title: str | None = None
    last_name: str = Field(min_length=1)
    first_name: str = Field(min_length=1)
    position: str | None = None
    company_name: str | None = None
    birth_date: date | None = None
    birth_place: str | None = None
    street: str | None = None
    postal_code: str | None = None
    city: str | None = None
    country: str | None = None
    phone: str | None = None
    work_phone: str | None = None
    email: str | None = None
    work_email: str | None = None


class EmployerOut(EmployerBase, ORM):
    id: int
    school_id: int


class SchoolBase(BaseModel):
    name: str = Field(min_length=1)
    legal_name: str | None = None
    street: str | None = None
    postal_code: str | None = None
    city: str | None = None
    country: str | None = "Deutschland"
    establishment: str | None = None
    phone: str | None = None
    email: str | None = None
    website: str | None = None
    director_title: str | None = None
    director_last_name: str | None = None
    director_first_name: str | None = None
    director_phone: str | None = None
    director_email: str | None = None
    notes: str | None = None


class SchoolOut(SchoolBase, ORM):
    id: int
    created_at: datetime
    employers: list[EmployerOut] = []
    student_count: int = 0
    intakes: list[str] = []


# --- Students ---
class StudentBase(BaseModel):
    intake_id: int
    school_id: int | None = None
    last_name: str = Field(min_length=1)
    first_name: str = Field(min_length=1)
    gender: Literal["M", "F"] | None = None
    birth_date: date | None = None
    birth_place: str | None = None
    birth_country: str | None = None
    nationality: str | None = None
    marital_status: str | None = None
    children_count: int | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    city: str | None = None
    postal_code: str | None = None
    country: str | None = None
    father_name: str | None = None
    mother_name: str | None = None
    emergency_contact_name: str | None = None
    emergency_contact_phone: str | None = None
    passport_number: str | None = None
    passport_issue_date: date | None = None
    passport_expiry_date: date | None = None
    passport_issue_place: str | None = None
    diploma: str | None = None
    diploma_year: int | None = None
    school: str | None = None
    profession: str | None = None
    german_level: GermanLevel | None = None
    german_certificate_date: date | None = None
    german_certificate_institute: str | None = None
    recognition_status: RecognitionStatus = "non_commencee"
    visa_status: VisaStatus = "non_commence"
    visa_appointment_date: date | None = None
    host_institution: str | None = None
    host_city: str | None = None
    training_start_date: date | None = None
    departure_date: date | None = None
    notes: str | None = None


class StudentCreate(StudentBase):
    pass


class StudentUpdate(StudentBase):
    pass


class StudentOut(StudentBase, ORM):
    id: int
    intake_name: str | None = None
    school_name: str | None = None
    created_at: datetime
    updated_at: datetime
    documents_total: int = 0
    documents_done: int = 0


# --- Templates ---
class TemplateFieldBase(BaseModel):
    name: str = Field(min_length=1)
    label: str | None = None
    field_type: FieldType = "text"
    options: list[str] = []
    page: int = 0
    x: float = 0
    y: float = 0
    width: float = 120
    height: float = 14
    font_size: float = 10
    mapping: str | None = None
    default_value: str | None = None


class TemplateFieldCreate(TemplateFieldBase):
    pass


class TemplateFieldUpdate(BaseModel):
    name: str | None = None
    label: str | None = None
    field_type: FieldType | None = None
    page: int | None = None
    x: float | None = None
    y: float | None = None
    width: float | None = None
    height: float | None = None
    font_size: float | None = None
    mapping: str | None = None
    default_value: str | None = None


class TemplateFieldOut(TemplateFieldBase, ORM):
    id: int
    source: Literal["acroform", "overlay"]


class TemplateOut(ORM):
    id: int
    name: str
    description: str | None
    original_filename: str
    page_count: int
    page_sizes: list[dict]
    kind: str
    created_at: datetime
    field_count: int = 0
    mapped_count: int = 0


class TemplateDetail(TemplateOut):
    fields: list[TemplateFieldOut] = []


class TemplateUpdate(BaseModel):
    name: str | None = None
    description: str | None = None


# --- Student documents ---
class DocumentFieldValue(BaseModel):
    field_id: int
    name: str
    label: str | None
    field_type: str
    options: list[str]
    mapping: str | None
    source: str
    page: int
    value: str
    overridden: bool


class StudentDocumentOut(ORM):
    id: int
    student_id: int
    template_id: int
    template_name: str = ""
    employer1_id: int | None = None
    employer2_id: int | None = None
    status: DocStatus
    notes: str | None
    created_at: datetime
    updated_at: datetime


class StudentDocumentDetail(StudentDocumentOut):
    student_name: str
    school_id: int | None = None
    school_name: str | None = None
    employers: list[EmployerOut] = []
    uses_employers: list[int] = []
    page_count: int
    page_sizes: list[dict]
    fields: list[DocumentFieldValue]


class StudentDocumentCreate(BaseModel):
    template_id: int


class StudentDocumentUpdate(BaseModel):
    status: DocStatus | None = None
    notes: str | None = None
    values: dict[str, str | None] | None = None
    employer1_id: int | None = None
    employer2_id: int | None = None


# --- Attachments / deadlines / audit ---
class AttachmentOut(ORM):
    id: int
    student_id: int
    category: str
    original_filename: str
    content_type: str | None
    size: int
    uploaded_at: datetime


class DeadlineBase(BaseModel):
    title: str = Field(min_length=1)
    due_date: date
    done: bool = False
    notes: str | None = None


class DeadlineCreate(DeadlineBase):
    pass


class DeadlineUpdate(BaseModel):
    title: str | None = None
    due_date: date | None = None
    done: bool | None = None
    notes: str | None = None


class DeadlineOut(DeadlineBase, ORM):
    id: int
    student_id: int
    student_name: str | None = None


class AuditOut(ORM):
    id: int
    user_name: str | None
    action: str
    entity_type: str
    entity_id: int | None
    student_id: int | None
    details: str | None
    created_at: datetime


class Alert(BaseModel):
    level: Literal["danger", "warning", "info"]
    kind: str
    message: str
    student_id: int | None = None
    student_name: str | None = None
    due_date: date | None = None


class Dashboard(BaseModel):
    intakes: int
    open_intakes: int
    students: int
    templates: int
    schools: int = 0
    documents_by_status: dict[str, int]
    visa_by_status: dict[str, int]
    recognition_by_status: dict[str, int]
    german_levels: dict[str, int]
    alerts: list[Alert]
    upcoming_departures: list[StudentOut]


Token.model_rebuild()
