import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { GERMAN_LEVELS, RECOGNITION_STATUS, VISA_STATUS, entries } from '../../core/labels';
import { Intake, School, Student } from '../../core/models';
import { ToastService } from '../../core/toast.service';

interface FieldDef {
  key: keyof Student;
  label: string;
  type?: 'text' | 'date' | 'number' | 'email' | 'select' | 'textarea';
  options?: { value: string; label: string }[];
  required?: boolean;
  col?: string;
}

const opts = (rec: Record<string, { label: string }>) => entries(rec).map((e) => ({ value: e.key, label: e.value.label }));

const SECTIONS: { title: string; icon: string; fields: FieldDef[] }[] = [
  {
    title: 'Identité',
    icon: 'bi-person-vcard',
    fields: [
      { key: 'last_name', label: 'Nom', required: true },
      { key: 'first_name', label: 'Prénom(s)', required: true },
      { key: 'gender', label: 'Sexe', type: 'select', options: [{ value: 'M', label: 'Masculin' }, { value: 'F', label: 'Féminin' }] },
      { key: 'birth_date', label: 'Date de naissance', type: 'date' },
      { key: 'birth_place', label: 'Lieu de naissance' },
      { key: 'birth_country', label: 'Pays de naissance' },
      { key: 'nationality', label: 'Nationalité' },
      {
        key: 'marital_status',
        label: 'Situation matrimoniale',
        type: 'select',
        options: ['Célibataire', 'Marié(e)', 'Divorcé(e)', 'Veuf(ve)'].map((v) => ({ value: v, label: v })),
      },
      { key: 'children_count', label: "Nombre d'enfants", type: 'number' },
    ],
  },
  {
    title: 'Contact',
    icon: 'bi-telephone',
    fields: [
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'phone', label: 'Téléphone' },
      { key: 'address', label: 'Adresse', col: 'col-md-8' },
      { key: 'postal_code', label: 'Code postal' },
      { key: 'city', label: 'Ville' },
      { key: 'country', label: 'Pays de résidence' },
    ],
  },
  {
    title: 'Famille & urgence',
    icon: 'bi-people',
    fields: [
      { key: 'father_name', label: 'Nom du père' },
      { key: 'mother_name', label: 'Nom de la mère' },
      { key: 'emergency_contact_name', label: "Contact d'urgence" },
      { key: 'emergency_contact_phone', label: 'Tél. contact d’urgence' },
    ],
  },
  {
    title: 'Passeport',
    icon: 'bi-passport',
    fields: [
      { key: 'passport_number', label: 'Numéro' },
      { key: 'passport_issue_date', label: 'Date de délivrance', type: 'date' },
      { key: 'passport_expiry_date', label: "Date d'expiration", type: 'date' },
      { key: 'passport_issue_place', label: 'Lieu de délivrance' },
    ],
  },
  {
    title: 'Formation & allemand',
    icon: 'bi-mortarboard',
    fields: [
      { key: 'diploma', label: 'Diplôme' },
      { key: 'diploma_year', label: 'Année du diplôme', type: 'number' },
      { key: 'school', label: 'Établissement' },
      { key: 'profession', label: 'Profession actuelle' },
      { key: 'german_level', label: "Niveau d'allemand", type: 'select', options: GERMAN_LEVELS.map((l) => ({ value: l, label: l })) },
      { key: 'german_certificate_date', label: 'Date du certificat', type: 'date' },
      { key: 'german_certificate_institute', label: 'Institut (Goethe, telc, ÖSD…)' },
    ],
  },
  {
    title: 'Parcours Allemagne',
    icon: 'bi-airplane',
    fields: [
      { key: 'recognition_status', label: 'Reconnaissance (Anerkennung)', type: 'select', options: opts(RECOGNITION_STATUS), required: true },
      { key: 'visa_status', label: 'Statut visa', type: 'select', options: opts(VISA_STATUS), required: true },
      { key: 'visa_appointment_date', label: 'Date RDV visa', type: 'date' },
      { key: 'host_institution', label: "Établissement d'accueil (école / hôpital)" },
      { key: 'host_city', label: "Ville d'accueil" },
      { key: 'training_start_date', label: 'Début de formation', type: 'date' },
      { key: 'departure_date', label: 'Date de départ', type: 'date' },
      { key: 'notes', label: 'Notes', type: 'textarea', col: 'col-12' },
    ],
  },
];

@Component({
  selector: 'app-student-form',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <nav class="small mb-2"><a routerLink="/etudiants">Étudiants</a> / {{ id ? 'Modifier' : 'Nouveau' }}</nav>
    <h1 class="h3 mb-3">{{ id ? 'Modifier l’étudiant' : 'Nouvel étudiant' }}</h1>
    <form (ngSubmit)="save()" #f="ngForm">
      <div class="card border-0 shadow-sm mb-3">
        <div class="card-body">
          <label class="form-label fw-semibold">Rentrée *</label>
          <select class="form-select" name="intake_id" [(ngModel)]="model['intake_id']" required>
            @for (i of intakes; track i.id) {<option [ngValue]="i.id">{{ i.name }}</option>}
          </select>
          @if (!intakes.length) {<div class="form-text text-danger">Créez d'abord une rentrée.</div>}
          <label class="form-label fw-semibold mt-3">École / employeur en Allemagne</label>
          <select class="form-select" name="school_id" [(ngModel)]="model['school_id']">
            <option [ngValue]="null">— Non attribuée —</option>
            @for (s of schoolOptions(); track s.id) {<option [ngValue]="s.id">{{ s.name }}@if (s.city) { · {{ s.city }}}</option>}
          </select>
          <div class="form-text">Les informations de l'école, de son directeur et de ses employeurs seront utilisées dans les documents.</div>
        </div>
      </div>
      @for (section of sections; track section.title) {
        <div class="card border-0 shadow-sm mb-3">
          <div class="card-header bg-white fw-semibold"><i class="bi {{ section.icon }} me-1"></i>{{ section.title }}</div>
          <div class="card-body row g-3">
            @for (fd of section.fields; track fd.key) {
              <div [class]="fd.col || 'col-md-4'">
                <label class="form-label small mb-1">{{ fd.label }}@if (fd.required) { *}</label>
                @switch (fd.type) {
                  @case ('select') {
                    <select class="form-select" [name]="fd.key" [(ngModel)]="model[fd.key]" [required]="!!fd.required">
                      @if (!fd.required) {<option [ngValue]="null">—</option>}
                      @for (o of fd.options; track o.value) {<option [ngValue]="o.value">{{ o.label }}</option>}
                    </select>
                  }
                  @case ('textarea') {
                    <textarea class="form-control" rows="3" [name]="fd.key" [(ngModel)]="model[fd.key]"></textarea>
                  }
                  @default {
                    <input class="form-control" [type]="fd.type || 'text'" [name]="fd.key" [(ngModel)]="model[fd.key]" [required]="!!fd.required" />
                  }
                }
              </div>
            }
          </div>
        </div>
      }
      <div class="d-flex gap-2 justify-content-end sticky-bottom bg-light py-3">
        <a class="btn btn-outline-secondary" [routerLink]="id ? ['/etudiants', id] : ['/etudiants']">Annuler</a>
        <button class="btn btn-primary" [disabled]="f.invalid || saving"><i class="bi bi-check-lg me-1"></i>Enregistrer</button>
      </div>
    </form>
  `,
})
export class StudentFormComponent implements OnInit {
  @Input() id?: string;
  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  sections = SECTIONS;
  intakes: Intake[] = [];
  schools: School[] = [];
  saving = false;
  model: Record<string, any> = { recognition_status: 'non_commencee', visa_status: 'non_commence' };

  ngOnInit(): void {
    this.api.schools().subscribe((s) => (this.schools = s));
    this.api.intakes().subscribe((list) => {
      this.intakes = list;
      if (!this.id && !this.model['intake_id']) {
        const r = this.route.snapshot.queryParamMap.get('rentree');
        this.model['intake_id'] = r ? +r : list.find((i) => i.status === 'ouverte')?.id ?? list[0]?.id;
      }
    });
    if (this.id) this.api.student(+this.id).subscribe((s) => (this.model = { ...s }));
  }

  schoolOptions(): School[] {
    const intake = this.intakes.find((i) => i.id === this.model['intake_id']);
    const ids = new Set((intake?.schools || []).map((s) => s.id));
    const list = ids.size ? this.schools.filter((s) => ids.has(s.id)) : this.schools;
    const current = this.schools.find((s) => s.id === this.model['school_id']);
    return current && !list.includes(current) ? [...list, current] : list;
  }

  save(): void {
    this.saving = true;
    const body: Record<string, any> = {};
    for (const [k, v] of Object.entries(this.model)) body[k] = v === '' ? null : v;
    const req = this.id ? this.api.updateStudent(+this.id, body) : this.api.createStudent(body);
    req.subscribe({
      next: (s) => {
        this.toast.show('Étudiant enregistré');
        this.router.navigate(['/etudiants', s.id]);
      },
      error: (e) => {
        this.saving = false;
        this.toast.error(e);
      },
    });
  }
}
