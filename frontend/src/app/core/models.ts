export type Role = 'admin' | 'agent';
export type DocStatus = 'a_remplir' | 'rempli' | 'valide' | 'envoye';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface TemplateBrief {
  id: number;
  name: string;
}

export interface SchoolBrief {
  id: number;
  name: string;
  city: string | null;
}

export interface Employer {
  id: number;
  school_id: number;
  title: string | null;
  last_name: string;
  first_name: string;
  position: string | null;
  company_name: string | null;
  birth_date: string | null;
  birth_place: string | null;
  street: string | null;
  postal_code: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
  work_phone: string | null;
  email: string | null;
  work_email: string | null;
}

export interface School {
  id: number;
  name: string;
  legal_name: string | null;
  street: string | null;
  postal_code: string | null;
  city: string | null;
  country: string | null;
  establishment: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  director_title: string | null;
  director_last_name: string | null;
  director_first_name: string | null;
  director_phone: string | null;
  director_email: string | null;
  notes: string | null;
  created_at?: string;
  employers: Employer[];
  student_count?: number;
  intakes?: string[];
}

export interface Intake {
  id: number;
  name: string;
  year: number;
  start_date: string | null;
  description: string | null;
  status: 'ouverte' | 'cloturee';
  created_at: string;
  templates: TemplateBrief[];
  schools: SchoolBrief[];
  student_count: number;
  documents_total: number;
  documents_done: number;
}

export interface Student {
  id: number;
  intake_id: number;
  intake_name?: string | null;
  school_id: number | null;
  school_name?: string | null;
  last_name: string;
  first_name: string;
  gender: 'M' | 'F' | null;
  birth_date: string | null;
  birth_place: string | null;
  birth_country: string | null;
  nationality: string | null;
  marital_status: string | null;
  children_count: number | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  postal_code: string | null;
  country: string | null;
  father_name: string | null;
  mother_name: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  passport_number: string | null;
  passport_issue_date: string | null;
  passport_expiry_date: string | null;
  passport_issue_place: string | null;
  diploma: string | null;
  diploma_year: number | null;
  school: string | null;
  profession: string | null;
  german_level: string | null;
  german_certificate_date: string | null;
  german_certificate_institute: string | null;
  recognition_status: string;
  visa_status: string;
  visa_appointment_date: string | null;
  host_institution: string | null;
  host_city: string | null;
  training_start_date: string | null;
  departure_date: string | null;
  notes: string | null;
  created_at?: string;
  updated_at?: string;
  documents_total?: number;
  documents_done?: number;
}

export interface TemplateField {
  id: number;
  name: string;
  label: string | null;
  source: 'acroform' | 'overlay';
  field_type: 'text' | 'multiline' | 'checkbox' | 'radio' | 'choice';
  options: string[];
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  font_size: number;
  mapping: string | null;
  default_value: string | null;
}

export interface PageSize {
  width: number;
  height: number;
}

export interface DocTemplate {
  id: number;
  name: string;
  description: string | null;
  original_filename: string;
  page_count: number;
  page_sizes: PageSize[];
  kind: 'acroform' | 'flat' | 'mixed';
  created_at: string;
  field_count: number;
  mapped_count: number;
  fields?: TemplateField[];
}

export interface StudentField {
  key: string;
  label: string;
  group: string;
  type?: string;
}

export interface StudentDocument {
  id: number;
  student_id: number;
  template_id: number;
  template_name: string;
  employer1_id: number | null;
  employer2_id: number | null;
  status: DocStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentFieldValue {
  field_id: number;
  name: string;
  label: string | null;
  field_type: string;
  options: string[];
  mapping: string | null;
  source: string;
  page: number;
  value: string;
  overridden: boolean;
}

export interface StudentDocumentDetail extends StudentDocument {
  student_name: string;
  school_id: number | null;
  school_name: string | null;
  employers: Employer[];
  uses_employers: number[];
  page_count: number;
  page_sizes: PageSize[];
  fields: DocumentFieldValue[];
}

export interface Attachment {
  id: number;
  student_id: number;
  category: string;
  original_filename: string;
  content_type: string | null;
  size: number;
  uploaded_at: string;
}

export interface Deadline {
  id: number;
  student_id: number;
  student_name?: string | null;
  title: string;
  due_date: string;
  done: boolean;
  notes: string | null;
}

export interface AuditEntry {
  id: number;
  user_name: string | null;
  action: string;
  entity_type: string;
  entity_id: number | null;
  student_id: number | null;
  details: string | null;
  created_at: string;
}

export interface Alert {
  level: 'danger' | 'warning' | 'info';
  kind: string;
  message: string;
  student_id: number | null;
  student_name: string | null;
  due_date: string | null;
}

export interface Dashboard {
  intakes: number;
  open_intakes: number;
  students: number;
  templates: number;
  schools: number;
  documents_by_status: Record<string, number>;
  visa_by_status: Record<string, number>;
  recognition_by_status: Record<string, number>;
  german_levels: Record<string, number>;
  alerts: Alert[];
  upcoming_departures: Student[];
}
