import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  Alert,
  Attachment,
  AuditEntry,
  Dashboard,
  Deadline,
  Employer,
  School,
  DocTemplate,
  Intake,
  Student,
  StudentDocument,
  StudentDocumentDetail,
  StudentField,
  TemplateField,
  User,
} from './models';

function params(obj: Record<string, unknown>): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
  }
  return p;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  // Dashboard
  dashboard(intakeId?: number | null) {
    return this.http.get<Dashboard>('/api/dashboard', { params: params({ intake_id: intakeId }) });
  }
  alerts() {
    return this.http.get<Alert[]>('/api/alerts');
  }
  allDeadlines(includeDone = false) {
    return this.http.get<Deadline[]>('/api/deadlines', { params: params({ include_done: includeDone }) });
  }
  audit(limit = 300) {
    return this.http.get<AuditEntry[]>('/api/audit', { params: params({ limit }) });
  }

  // Intakes
  intakes() {
    return this.http.get<Intake[]>('/api/intakes');
  }
  intake(id: number) {
    return this.http.get<Intake>(`/api/intakes/${id}`);
  }
  createIntake(body: Partial<Intake> & { template_ids: number[]; school_ids: number[] }) {
    return this.http.post<Intake>('/api/intakes', body);
  }
  updateIntake(id: number, body: Partial<Intake> & { template_ids?: number[]; school_ids?: number[] }) {
    return this.http.put<Intake>(`/api/intakes/${id}`, body);
  }
  deleteIntake(id: number) {
    return this.http.delete<void>(`/api/intakes/${id}`);
  }

  // Schools & employers
  schools() {
    return this.http.get<School[]>('/api/schools');
  }
  school(id: number) {
    return this.http.get<School>(`/api/schools/${id}`);
  }
  createSchool(body: Partial<School>) {
    return this.http.post<School>('/api/schools', body);
  }
  updateSchool(id: number, body: Partial<School>) {
    return this.http.put<School>(`/api/schools/${id}`, body);
  }
  deleteSchool(id: number) {
    return this.http.delete<void>(`/api/schools/${id}`);
  }
  createEmployer(schoolId: number, body: Partial<Employer>) {
    return this.http.post<Employer>(`/api/schools/${schoolId}/employers`, body);
  }
  updateEmployer(schoolId: number, id: number, body: Partial<Employer>) {
    return this.http.put<Employer>(`/api/schools/${schoolId}/employers/${id}`, body);
  }
  deleteEmployer(schoolId: number, id: number) {
    return this.http.delete<void>(`/api/schools/${schoolId}/employers/${id}`);
  }

  // Students
  students(filters: Record<string, unknown> = {}) {
    return this.http.get<Student[]>('/api/students', { params: params(filters) });
  }
  student(id: number) {
    return this.http.get<Student>(`/api/students/${id}`);
  }
  createStudent(body: Partial<Student>) {
    return this.http.post<Student>('/api/students', body);
  }
  updateStudent(id: number, body: Partial<Student>) {
    return this.http.put<Student>(`/api/students/${id}`, body);
  }
  deleteStudent(id: number) {
    return this.http.delete<void>(`/api/students/${id}`);
  }
  studentDocuments(id: number) {
    return this.http.get<StudentDocument[]>(`/api/students/${id}/documents`);
  }
  addStudentDocument(id: number, templateId: number) {
    return this.http.post<StudentDocument>(`/api/students/${id}/documents`, { template_id: templateId });
  }
  attachments(id: number) {
    return this.http.get<Attachment[]>(`/api/students/${id}/attachments`);
  }
  uploadAttachment(id: number, file: File, category: string) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('category', category);
    return this.http.post<Attachment>(`/api/students/${id}/attachments`, fd);
  }
  deleteAttachment(studentId: number, id: number) {
    return this.http.delete<void>(`/api/students/${studentId}/attachments/${id}`);
  }
  deadlines(id: number) {
    return this.http.get<Deadline[]>(`/api/students/${id}/deadlines`);
  }
  createDeadline(id: number, body: Partial<Deadline>) {
    return this.http.post<Deadline>(`/api/students/${id}/deadlines`, body);
  }
  updateDeadline(studentId: number, id: number, body: Partial<Deadline>) {
    return this.http.put<Deadline>(`/api/students/${studentId}/deadlines/${id}`, body);
  }
  deleteDeadline(studentId: number, id: number) {
    return this.http.delete<void>(`/api/students/${studentId}/deadlines/${id}`);
  }
  studentHistory(id: number) {
    return this.http.get<AuditEntry[]>(`/api/students/${id}/history`);
  }

  // Documents
  document(id: number) {
    return this.http.get<StudentDocumentDetail>(`/api/documents/${id}`);
  }
  updateDocument(id: number, body: { status?: string; notes?: string; values?: Record<string, string | null>; employer1_id?: number | null; employer2_id?: number | null }) {
    return this.http.put<StudentDocumentDetail>(`/api/documents/${id}`, body);
  }
  resetDocument(id: number) {
    return this.http.post<StudentDocumentDetail>(`/api/documents/${id}/reset`, {});
  }
  deleteDocument(id: number) {
    return this.http.delete<void>(`/api/documents/${id}`);
  }

  // Templates
  templates() {
    return this.http.get<DocTemplate[]>('/api/templates');
  }
  template(id: number) {
    return this.http.get<DocTemplate>(`/api/templates/${id}`);
  }
  studentFields() {
    return this.http.get<StudentField[]>('/api/templates/student-fields');
  }
  uploadTemplate(file: File, name: string, description: string) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('name', name);
    if (description) fd.append('description', description);
    return this.http.post<DocTemplate>('/api/templates', fd);
  }
  updateTemplate(id: number, body: { name?: string; description?: string | null }) {
    return this.http.put<DocTemplate>(`/api/templates/${id}`, body);
  }
  deleteTemplate(id: number) {
    return this.http.delete<void>(`/api/templates/${id}`);
  }
  addField(templateId: number, body: Partial<TemplateField>) {
    return this.http.post<TemplateField>(`/api/templates/${templateId}/fields`, body);
  }
  updateField(templateId: number, id: number, body: Partial<TemplateField>) {
    return this.http.put<TemplateField>(`/api/templates/${templateId}/fields/${id}`, body);
  }
  deleteField(templateId: number, id: number) {
    return this.http.delete<void>(`/api/templates/${templateId}/fields/${id}`);
  }

  // Users
  users() {
    return this.http.get<User[]>('/api/users');
  }
  createUser(body: { email: string; full_name: string; password: string; role: string }) {
    return this.http.post<User>('/api/users', body);
  }
  updateUser(id: number, body: Partial<User> & { password?: string }) {
    return this.http.put<User>(`/api/users/${id}`, body);
  }
  changePassword(current_password: string, new_password: string) {
    return this.http.post<void>('/api/auth/change-password', { current_password, new_password });
  }

  // Files
  blob(url: string): Observable<Blob> {
    return this.http.get(url, { responseType: 'blob' });
  }

  download(url: string, fallbackName: string): Observable<void> {
    return this.http.get(url, { responseType: 'blob', observe: 'response' }).pipe(
      map((res: HttpResponse<Blob>) => {
        const header = res.headers.get('Content-Disposition') || '';
        const match = /filename="?([^";]+)"?/.exec(header);
        const a = document.createElement('a');
        const objectUrl = URL.createObjectURL(res.body as Blob);
        a.href = objectUrl;
        a.download = match ? match[1] : fallbackName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }),
    );
  }
}
