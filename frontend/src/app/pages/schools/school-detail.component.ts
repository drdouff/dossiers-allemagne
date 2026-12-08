import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Employer, School } from '../../core/models';
import { ToastService } from '../../core/toast.service';

interface Def {
  key: string;
  label: string;
  type?: string;
  col?: string;
  required?: boolean;
  hint?: string;
}

const SCHOOL_SECTIONS: { title: string; fields: Def[] }[] = [
  {
    title: 'École / entreprise',
    fields: [
      { key: 'name', label: 'Nom de l’école', required: true, col: 'col-md-6' },
      { key: 'legal_name', label: 'Nom de l’entreprise (raison sociale)', col: 'col-md-6', hint: 'ex. Klinikum Köln gGmbH — utilisé comme « Arbeitgeber »' },
      { key: 'street', label: 'Rue, n°', col: 'col-md-6' },
      { key: 'postal_code', label: 'Code postal', col: 'col-md-2' },
      { key: 'city', label: 'Ville', col: 'col-md-4' },
      { key: 'country', label: 'Pays', col: 'col-md-4' },
      { key: 'phone', label: 'Téléphone', col: 'col-md-4' },
      { key: 'email', label: 'Email', type: 'email', col: 'col-md-4' },
      { key: 'establishment', label: 'Établissement (Betriebsstätte : nom, adresse)', col: 'col-md-8' },
      { key: 'website', label: 'Site web', col: 'col-md-4' },
    ],
  },
  {
    title: 'Directeur',
    fields: [
      { key: 'director_title', label: 'Titre', col: 'col-md-2', hint: 'Herr, Frau, Dr.' },
      { key: 'director_last_name', label: 'Nom', col: 'col-md-5' },
      { key: 'director_first_name', label: 'Prénom', col: 'col-md-5' },
      { key: 'director_phone', label: 'Téléphone', col: 'col-md-6' },
      { key: 'director_email', label: 'Email', type: 'email', col: 'col-md-6' },
      { key: 'notes', label: 'Notes', type: 'textarea', col: 'col-12' },
    ],
  },
];

const EMPLOYER_FIELDS: Def[] = [
  { key: 'title', label: 'Titre', col: 'col-md-2' },
  { key: 'last_name', label: 'Nom', required: true, col: 'col-md-5' },
  { key: 'first_name', label: 'Prénom', required: true, col: 'col-md-5' },
  { key: 'position', label: 'Fonction', col: 'col-md-6', hint: 'ex. Personalleitung, Pflegedienstleitung' },
  { key: 'company_name', label: 'Nom de l’entreprise (si différente)', col: 'col-md-6' },
  { key: 'birth_date', label: 'Date de naissance', type: 'date', col: 'col-md-4' },
  { key: 'birth_place', label: 'Lieu de naissance', col: 'col-md-8' },
  { key: 'street', label: 'Rue, n°', col: 'col-md-6' },
  { key: 'postal_code', label: 'Code postal', col: 'col-md-2' },
  { key: 'city', label: 'Ville', col: 'col-md-4' },
  { key: 'country', label: 'Pays', col: 'col-md-4' },
  { key: 'phone', label: 'Téléphone', col: 'col-md-4' },
  { key: 'work_phone', label: 'Téléphone professionnel', col: 'col-md-4' },
  { key: 'email', label: 'Email', type: 'email', col: 'col-md-6' },
  { key: 'work_email', label: 'Email professionnel', type: 'email', col: 'col-md-6' },
];

@Component({
  selector: 'app-school-detail',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <nav class="small mb-2"><a routerLink="/ecoles">Écoles & employeurs</a> / {{ isNew ? 'Nouvelle école' : model['name'] }}</nav>
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h1 class="h3 mb-0">{{ isNew ? 'Nouvelle école' : model['name'] }}</h1>
      @if (!isNew && auth.isAdmin()) {
        <button class="btn btn-outline-danger" (click)="remove()"><i class="bi bi-trash"></i></button>
      }
    </div>
    <div class="row g-3">
      <div class="col-xl-7">
        <form (ngSubmit)="save()" #f="ngForm">
          @for (section of sections; track section.title) {
            <div class="card border-0 shadow-sm mb-3">
              <div class="card-header bg-white fw-semibold">{{ section.title }}</div>
              <div class="card-body row g-2">
                @for (d of section.fields; track d.key) {
                  <div [class]="d.col || 'col-md-6'">
                    <label class="form-label small mb-0">{{ d.label }}@if (d.required) { *}</label>
                    @if (d.type === 'textarea') {
                      <textarea class="form-control form-control-sm" rows="2" [name]="d.key" [(ngModel)]="model[d.key]"></textarea>
                    } @else {
                      <input class="form-control form-control-sm" [type]="d.type || 'text'" [name]="d.key" [(ngModel)]="model[d.key]" [required]="!!d.required" />
                    }
                    @if (d.hint) {<div class="form-text mt-0">{{ d.hint }}</div>}
                  </div>
                }
              </div>
            </div>
          }
          <div class="text-end">
            <button class="btn btn-primary" [disabled]="f.invalid || saving"><i class="bi bi-check-lg me-1"></i>Enregistrer l'école</button>
          </div>
        </form>
      </div>
      <div class="col-xl-5">
        <div class="card border-0 shadow-sm">
          <div class="card-header bg-white d-flex justify-content-between align-items-center">
            <span class="fw-semibold">Employeurs ({{ employers.length }})</span>
            <button class="btn btn-sm btn-primary" [disabled]="isNew" (click)="editEmployer(null)"><i class="bi bi-person-plus me-1"></i>Ajouter</button>
          </div>
          @if (isNew) {
            <div class="card-body small text-muted">Enregistrez d'abord l'école pour ajouter ses employeurs.</div>
          } @else {
            <div class="card-body small text-muted pb-0">
              Dans les documents, « Employeur 1 » et « Employeur 2 » sont choisis parmi cette liste (par défaut les deux premiers).
            </div>
            <ul class="list-group list-group-flush">
              @for (e of employers; track e.id; let idx = $index) {
                <li class="list-group-item d-flex align-items-start">
                  <span class="badge text-bg-secondary me-2 mt-1">{{ idx + 1 }}</span>
                  <div class="flex-grow-1">
                    <div class="fw-semibold">{{ join([e.title, e.first_name, e.last_name], ' ') }}</div>
                    <div class="small text-muted">{{ join([e.position, e.work_phone || e.phone, e.work_email || e.email], ' · ') }}</div>
                  </div>
                  <button class="btn btn-sm btn-link" (click)="editEmployer(e)"><i class="bi bi-pencil"></i></button>
                  <button class="btn btn-sm btn-link text-danger" (click)="deleteEmployer(e)"><i class="bi bi-trash"></i></button>
                </li>
              } @empty {
                <li class="list-group-item text-muted small">Aucun employeur.</li>
              }
            </ul>
          }
        </div>
      </div>
    </div>

    @if (employerModel) {
      <div class="modal d-block" tabindex="-1" style="background: rgba(0,0,0,.4)">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
          <form class="modal-content" (ngSubmit)="saveEmployer()" #ef="ngForm">
            <div class="modal-header">
              <h5 class="modal-title">{{ employerModel['id'] ? 'Modifier l’employeur' : 'Nouvel employeur' }}</h5>
              <button type="button" class="btn-close" (click)="employerModel = null"></button>
            </div>
            <div class="modal-body row g-2">
              @for (d of employerFields; track d.key) {
                <div [class]="d.col || 'col-md-6'">
                  <label class="form-label small mb-0">{{ d.label }}@if (d.required) { *}</label>
                  <input class="form-control form-control-sm" [type]="d.type || 'text'" [name]="d.key" [(ngModel)]="employerModel[d.key]" [required]="!!d.required" />
                  @if (d.hint) {<div class="form-text mt-0">{{ d.hint }}</div>}
                </div>
              }
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="employerModel = null">Annuler</button>
              <button class="btn btn-primary" [disabled]="ef.invalid">Enregistrer</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class SchoolDetailComponent implements OnInit {
  @Input() id!: string;
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  auth = inject(AuthService);
  sections = SCHOOL_SECTIONS;
  employerFields = EMPLOYER_FIELDS;
  model: Record<string, any> = { country: 'Deutschland' };
  employers: Employer[] = [];
  employerModel: Record<string, any> | null = null;
  saving = false;

  join(parts: (string | null | undefined)[], sep: string): string {
    return parts.filter(Boolean).join(sep);
  }

  get isNew(): boolean {
    return this.id === 'nouveau';
  }

  ngOnInit(): void {
    if (!this.isNew) this.load();
  }

  load(): void {
    this.api.school(+this.id).subscribe((s) => {
      this.model = { ...s };
      this.employers = s.employers;
    });
  }

  private clean(obj: Record<string, any>, keys: string[]): Record<string, any> {
    const body: Record<string, any> = {};
    keys.forEach((k) => (body[k] = obj[k] === '' || obj[k] === undefined ? null : obj[k]));
    return body;
  }

  save(): void {
    this.saving = true;
    const body = this.clean(this.model, this.sections.flatMap((s) => s.fields.map((f) => f.key))) as Partial<School>;
    const req = this.isNew ? this.api.createSchool(body) : this.api.updateSchool(+this.id, body);
    req.subscribe({
      next: (s) => {
        this.saving = false;
        this.toast.show('École enregistrée');
        if (this.isNew) this.router.navigate(['/ecoles', s.id]).then(() => ((this.id = String(s.id)), this.load()));
      },
      error: (e) => ((this.saving = false), this.toast.error(e)),
    });
  }

  remove(): void {
    if (!confirm('Supprimer cette école et ses employeurs ? Les étudiants rattachés n’auront plus d’école.')) return;
    this.api.deleteSchool(+this.id).subscribe({ next: () => this.router.navigate(['/ecoles']), error: (e) => this.toast.error(e) });
  }

  editEmployer(e: Employer | null): void {
    this.employerModel = e ? { ...e } : { country: this.model['country'] || null };
  }

  saveEmployer(): void {
    const m = this.employerModel!;
    const body = this.clean(m, this.employerFields.map((f) => f.key)) as Partial<Employer>;
    const req = m['id'] ? this.api.updateEmployer(+this.id, m['id'], body) : this.api.createEmployer(+this.id, body);
    req.subscribe({
      next: () => {
        this.employerModel = null;
        this.toast.show('Employeur enregistré');
        this.load();
      },
      error: (e) => this.toast.error(e),
    });
  }

  deleteEmployer(e: Employer): void {
    if (!confirm(`Supprimer ${e.first_name} ${e.last_name} ?`)) return;
    this.api.deleteEmployer(+this.id, e.id).subscribe({ next: () => this.load(), error: (err) => this.toast.error(err) });
  }
}
