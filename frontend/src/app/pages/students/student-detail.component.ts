import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ATTACHMENT_CATEGORIES, DOC_STATUS, RECOGNITION_STATUS, VISA_STATUS, entries } from '../../core/labels';
import { Attachment, AuditEntry, Deadline, DocTemplate, Student, StudentDocument } from '../../core/models';
import { ToastService } from '../../core/toast.service';

type Tab = 'infos' | 'documents' | 'pieces' | 'echeances' | 'historique';

@Component({
  selector: 'app-student-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule],
  template: `
    @if (student; as s) {
      <nav class="small mb-2"><a routerLink="/etudiants">Étudiants</a> / <a [routerLink]="['/rentrees', s.intake_id]">{{ s.intake_name }}</a> / {{ s.last_name }} {{ s.first_name }}</nav>
      <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h1 class="h3 mb-1">{{ s.last_name }} {{ s.first_name }}</h1>
          <span class="badge text-bg-{{ visa[s.visa_status].color }} me-1">Visa : {{ visa[s.visa_status].label }}</span>
          <span class="badge text-bg-{{ recognition[s.recognition_status].color }} me-1">Reconnaissance : {{ recognition[s.recognition_status].label }}</span>
          @if (s.german_level) {<span class="badge text-bg-light border">Allemand {{ s.german_level }}</span>}
        </div>
        <div class="d-flex gap-2">
          <button class="btn btn-outline-primary" (click)="downloadZip()" [disabled]="zipping">
            @if (zipping) {<span class="spinner-border spinner-border-sm me-1"></span>} @else {<i class="bi bi-file-zip me-1"></i>}Dossier complet (ZIP)
          </button>
          <a class="btn btn-outline-secondary" [routerLink]="['/etudiants', s.id, 'modifier']"><i class="bi bi-pencil me-1"></i>Modifier</a>
          <button class="btn btn-outline-danger" (click)="remove()"><i class="bi bi-trash"></i></button>
        </div>
      </div>

      <ul class="nav nav-tabs mb-3">
        @for (t of tabs; track t.key) {
          <li class="nav-item">
            <button class="nav-link" [class.active]="tab === t.key" (click)="setTab(t.key)">
              <i class="bi {{ t.icon }} me-1"></i>{{ t.label }}
              @if (t.key === 'documents') {<span class="badge text-bg-secondary ms-1">{{ s.documents_done }}/{{ s.documents_total }}</span>}
              @if (t.key === 'pieces' && attachments.length) {<span class="badge text-bg-secondary ms-1">{{ attachments.length }}</span>}
            </button>
          </li>
        }
      </ul>

      @switch (tab) {
        @case ('infos') {
          <div class="row g-3">
            @for (g of infoGroups(s); track g.title) {
              <div class="col-md-6 col-xl-4">
                <div class="card border-0 shadow-sm h-100">
                  <div class="card-header bg-white fw-semibold">{{ g.title }}</div>
                  <div class="card-body">
                    <dl class="row mb-0 small">
                      @for (r of g.rows; track r[0]) {
                        <dt class="col-6 text-muted fw-normal">{{ r[0] }}</dt>
                        <dd class="col-6">{{ r[1] || '—' }}</dd>
                      }
                    </dl>
                  </div>
                </div>
              </div>
            }
            @if (s.notes) {
              <div class="col-12"><div class="card border-0 shadow-sm"><div class="card-body"><strong>Notes :</strong> <span style="white-space: pre-line">{{ s.notes }}</span></div></div></div>
            }
          </div>
        }
        @case ('documents') {
          <div class="card border-0 shadow-sm">
            <div class="card-body d-flex flex-wrap gap-2 align-items-center border-bottom">
              <select class="form-select w-auto" [(ngModel)]="newTemplateId">
                <option [ngValue]="null">Ajouter un autre document…</option>
                @for (t of availableTemplates(); track t.id) {<option [ngValue]="t.id">{{ t.name }}</option>}
              </select>
              <button class="btn btn-outline-primary" [disabled]="!newTemplateId" (click)="addDocument()"><i class="bi bi-plus-lg"></i> Ajouter</button>
            </div>
            <div class="table-responsive">
              <table class="table align-middle mb-0">
                <thead class="table-light"><tr><th>Document</th><th>Statut</th><th>Modifié le</th><th class="text-end">Actions</th></tr></thead>
                <tbody>
                  @for (d of documents; track d.id) {
                    <tr>
                      <td><i class="bi bi-file-earmark-pdf text-danger me-1"></i><a [routerLink]="['/documents', d.id]" class="fw-semibold text-decoration-none">{{ d.template_name }}</a></td>
                      <td>
                        <select class="form-select form-select-sm w-auto" [ngModel]="d.status" (ngModelChange)="setStatus(d, $event)">
                          @for (st of docStatusList; track st.key) {<option [value]="st.key">{{ st.value.label }}</option>}
                        </select>
                      </td>
                      <td class="small text-muted">{{ d.updated_at + 'Z' | date: 'dd/MM/yyyy HH:mm' }}</td>
                      <td class="text-end text-nowrap">
                        <a class="btn btn-sm btn-primary me-1" [routerLink]="['/documents', d.id]"><i class="bi bi-pencil-square me-1"></i>Remplir</a>
                        <button class="btn btn-sm btn-outline-secondary me-1" (click)="downloadDoc(d)" title="Télécharger"><i class="bi bi-download"></i></button>
                        <button class="btn btn-sm btn-outline-danger" (click)="removeDoc(d)" title="Retirer"><i class="bi bi-x-lg"></i></button>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="text-muted text-center py-4">Aucun document. Associez des modèles à la rentrée ou ajoutez-en ci-dessus.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
        @case ('pieces') {
          <div class="card border-0 shadow-sm">
            <div class="card-body d-flex flex-wrap gap-2 align-items-center border-bottom">
              <select class="form-select w-auto" [(ngModel)]="uploadCategory">
                @for (c of categoryList; track c.key) {<option [value]="c.key">{{ c.value }}</option>}
              </select>
              <input #file type="file" class="form-control w-auto" (change)="upload(file)" />
              @if (uploading) {<span class="spinner-border spinner-border-sm"></span>}
            </div>
            <div class="px-3 py-2 small">
              <span class="text-muted me-1">Pièces manquantes :</span>
              @for (c of missingCategories(); track c) {<span class="badge text-bg-warning me-1">{{ categories[c] }}</span>} @empty {<span class="text-success">aucune</span>}
            </div>
            <ul class="list-group list-group-flush">
              @for (a of attachments; track a.id) {
                <li class="list-group-item d-flex align-items-center">
                  <span class="badge text-bg-light border me-2">{{ categories[a.category] || a.category }}</span>
                  <a href="#" (click)="$event.preventDefault(); downloadAttachment(a)" class="flex-grow-1 text-decoration-none">{{ a.original_filename }}</a>
                  <span class="small text-muted me-3">{{ a.size / 1024 | number: '1.0-0' }} Ko · {{ a.uploaded_at + 'Z' | date: 'dd/MM/yyyy' }}</span>
                  <button class="btn btn-sm btn-outline-danger" (click)="removeAttachment(a)"><i class="bi bi-trash"></i></button>
                </li>
              } @empty {
                <li class="list-group-item text-muted">Aucune pièce justificative.</li>
              }
            </ul>
          </div>
        }
        @case ('echeances') {
          <div class="card border-0 shadow-sm">
            <form class="card-body row g-2 border-bottom" (ngSubmit)="addDeadline()">
              <div class="col-md-5"><input class="form-control" placeholder="ex. RDV ambassade, envoi dossier à l'école…" name="title" [(ngModel)]="newDeadline.title" required /></div>
              <div class="col-md-3"><input class="form-control" type="date" name="due" [(ngModel)]="newDeadline.due_date" required /></div>
              <div class="col-md-2"><button class="btn btn-primary w-100" [disabled]="!newDeadline.title || !newDeadline.due_date"><i class="bi bi-plus-lg"></i> Ajouter</button></div>
            </form>
            <ul class="list-group list-group-flush">
              @for (d of deadlines; track d.id) {
                <li class="list-group-item d-flex align-items-center">
                  <input class="form-check-input me-2" type="checkbox" [checked]="d.done" (change)="toggleDeadline(d)" />
                  <span class="flex-grow-1" [class.text-decoration-line-through]="d.done" [class.text-danger]="!d.done && isPast(d.due_date)">{{ d.title }}</span>
                  <span class="small text-muted me-3">{{ d.due_date | date: 'dd/MM/yyyy' }}</span>
                  <button class="btn btn-sm btn-outline-danger" (click)="removeDeadline(d)"><i class="bi bi-trash"></i></button>
                </li>
              } @empty {
                <li class="list-group-item text-muted">Aucune échéance.</li>
              }
            </ul>
          </div>
        }
        @case ('historique') {
          <div class="card border-0 shadow-sm">
            <ul class="list-group list-group-flush">
              @for (h of history; track h.id) {
                <li class="list-group-item small">
                  <span class="text-muted">{{ h.created_at + 'Z' | date: 'dd/MM/yyyy HH:mm' }}</span> ·
                  <strong>{{ h.user_name || 'Système' }}</strong> — {{ h.action }} {{ h.entity_type }}
                  @if (h.details) {<span class="text-muted">: {{ h.details }}</span>}
                </li>
              } @empty {
                <li class="list-group-item text-muted">Aucun historique.</li>
              }
            </ul>
          </div>
        }
      }
    }
  `,
})
export class StudentDetailComponent implements OnInit {
  @Input() id!: string;
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);

  student: Student | null = null;
  documents: StudentDocument[] = [];
  templates: DocTemplate[] = [];
  attachments: Attachment[] = [];
  deadlines: Deadline[] = [];
  history: AuditEntry[] = [];
  tab: Tab = 'documents';
  newTemplateId: number | null = null;
  uploadCategory = 'passeport';
  uploading = false;
  zipping = false;
  newDeadline = { title: '', due_date: '' };

  visa = VISA_STATUS;
  recognition = RECOGNITION_STATUS;
  categories = ATTACHMENT_CATEGORIES;
  categoryList = entries(ATTACHMENT_CATEGORIES);
  docStatusList = entries(DOC_STATUS);
  requiredCategories = ['passeport', 'acte_naissance', 'photo', 'diplome', 'certificat_allemand', 'cv'];
  tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'documents', label: 'Documents', icon: 'bi-file-earmark-pdf' },
    { key: 'infos', label: 'Informations', icon: 'bi-person-vcard' },
    { key: 'pieces', label: 'Pièces justificatives', icon: 'bi-paperclip' },
    { key: 'echeances', label: 'Échéances', icon: 'bi-alarm' },
    { key: 'historique', label: 'Historique', icon: 'bi-clock-history' },
  ];

  ngOnInit(): void {
    this.loadStudent();
    this.loadDocuments();
    this.api.templates().subscribe((t) => (this.templates = t));
    this.api.attachments(+this.id).subscribe((a) => (this.attachments = a));
    this.api.deadlines(+this.id).subscribe((d) => (this.deadlines = d));
  }

  setTab(t: Tab): void {
    this.tab = t;
    if (t === 'historique') this.api.studentHistory(+this.id).subscribe((h) => (this.history = h));
  }

  loadStudent(): void {
    this.api.student(+this.id).subscribe((s) => (this.student = s));
  }

  loadDocuments(): void {
    this.api.studentDocuments(+this.id).subscribe((d) => (this.documents = d));
  }

  infoGroups(s: Student) {
    const d = (v: string | null) => (v ? new Date(v).toLocaleDateString('fr-FR') : '');
    return [
      {
        title: 'Identité',
        rows: [
          ['Sexe', s.gender === 'M' ? 'Masculin' : s.gender === 'F' ? 'Féminin' : ''],
          ['Naissance', [d(s.birth_date), s.birth_place, s.birth_country].filter(Boolean).join(' · ')],
          ['Nationalité', s.nationality],
          ['Situation', s.marital_status],
          ['Enfants', s.children_count?.toString() ?? ''],
        ],
      },
      { title: 'Contact', rows: [['Email', s.email], ['Téléphone', s.phone], ['Adresse', [s.address, s.postal_code, s.city, s.country].filter(Boolean).join(', ')]] },
      {
        title: 'Famille & urgence',
        rows: [['Père', s.father_name], ['Mère', s.mother_name], ["Contact d'urgence", [s.emergency_contact_name, s.emergency_contact_phone].filter(Boolean).join(' · ')]],
      },
      {
        title: 'Passeport',
        rows: [['Numéro', s.passport_number], ['Délivré le', d(s.passport_issue_date)], ['Expire le', d(s.passport_expiry_date)], ['Lieu', s.passport_issue_place]],
      },
      {
        title: 'Formation & allemand',
        rows: [
          ['Diplôme', [s.diploma, s.diploma_year].filter(Boolean).join(' · ')],
          ['Établissement d’origine', s.school],
          ['Profession', s.profession],
          ['Allemand', [s.german_level, s.german_certificate_institute, d(s.german_certificate_date)].filter(Boolean).join(' · ')],
        ],
      },
      {
        title: 'Parcours Allemagne',
        rows: [
          ['École / employeur', s.school_name || ''],
          ['RDV visa', d(s.visa_appointment_date)],
          ['Accueil', [s.host_institution, s.host_city].filter(Boolean).join(' · ')],
          ['Début formation', d(s.training_start_date)],
          ['Départ', d(s.departure_date)],
        ],
      },
    ];
  }

  availableTemplates(): DocTemplate[] {
    const used = new Set(this.documents.map((d) => d.template_id));
    return this.templates.filter((t) => !used.has(t.id));
  }

  addDocument(): void {
    if (!this.newTemplateId) return;
    this.api.addStudentDocument(+this.id, this.newTemplateId).subscribe({
      next: () => {
        this.newTemplateId = null;
        this.loadDocuments();
        this.loadStudent();
      },
      error: (e) => this.toast.error(e),
    });
  }

  setStatus(d: StudentDocument, status: string): void {
    this.api.updateDocument(d.id, { status }).subscribe({
      next: (res) => {
        d.status = res.status;
        this.loadStudent();
        this.toast.show('Statut mis à jour');
      },
      error: (e) => this.toast.error(e),
    });
  }

  downloadDoc(d: StudentDocument): void {
    this.api.download(`/api/documents/${d.id}/pdf?download=true`, `${d.template_name}.pdf`).subscribe({ error: (e) => this.toast.error(e) });
  }

  removeDoc(d: StudentDocument): void {
    if (!confirm(`Retirer « ${d.template_name} » de cet étudiant ? Les valeurs saisies seront perdues.`)) return;
    this.api.deleteDocument(d.id).subscribe({ next: () => (this.loadDocuments(), this.loadStudent()), error: (e) => this.toast.error(e) });
  }

  downloadZip(): void {
    this.zipping = true;
    this.api.download(`/api/students/${this.id}/dossier.zip`, 'dossier.zip').subscribe({
      next: () => (this.zipping = false),
      error: (e) => ((this.zipping = false), this.toast.error(e)),
    });
  }

  missingCategories(): string[] {
    const have = new Set(this.attachments.map((a) => a.category));
    return this.requiredCategories.filter((c) => !have.has(c));
  }

  upload(input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (!file) return;
    this.uploading = true;
    this.api.uploadAttachment(+this.id, file, this.uploadCategory).subscribe({
      next: (a) => {
        this.attachments = [...this.attachments, a];
        this.uploading = false;
        input.value = '';
        this.toast.show('Pièce ajoutée');
      },
      error: (e) => ((this.uploading = false), this.toast.error(e)),
    });
  }

  downloadAttachment(a: Attachment): void {
    this.api.download(`/api/students/${this.id}/attachments/${a.id}`, a.original_filename).subscribe({ error: (e) => this.toast.error(e) });
  }

  removeAttachment(a: Attachment): void {
    if (!confirm(`Supprimer ${a.original_filename} ?`)) return;
    this.api.deleteAttachment(+this.id, a.id).subscribe({ next: () => (this.attachments = this.attachments.filter((x) => x.id !== a.id)), error: (e) => this.toast.error(e) });
  }

  addDeadline(): void {
    this.api.createDeadline(+this.id, this.newDeadline).subscribe({
      next: (d) => {
        this.deadlines = [...this.deadlines, d].sort((a, b) => a.due_date.localeCompare(b.due_date));
        this.newDeadline = { title: '', due_date: '' };
      },
      error: (e) => this.toast.error(e),
    });
  }

  toggleDeadline(d: Deadline): void {
    this.api.updateDeadline(+this.id, d.id, { done: !d.done }).subscribe({ next: (r) => (d.done = r.done), error: (e) => this.toast.error(e) });
  }

  removeDeadline(d: Deadline): void {
    this.api.deleteDeadline(+this.id, d.id).subscribe({ next: () => (this.deadlines = this.deadlines.filter((x) => x.id !== d.id)), error: (e) => this.toast.error(e) });
  }

  isPast(date: string): boolean {
    return date < new Date().toISOString().slice(0, 10);
  }

  remove(): void {
    if (!confirm('Supprimer définitivement cet étudiant, ses documents et ses pièces ?')) return;
    this.api.deleteStudent(+this.id).subscribe({
      next: () => {
        this.toast.show('Étudiant supprimé');
        this.router.navigate(['/etudiants']);
      },
      error: (e) => this.toast.error(e),
    });
  }
}
