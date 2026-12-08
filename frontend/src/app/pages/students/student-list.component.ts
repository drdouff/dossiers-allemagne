import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { GERMAN_LEVELS, RECOGNITION_STATUS, VISA_STATUS, entries } from '../../core/labels';
import { Intake, Student } from '../../core/models';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-student-list',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
      <h1 class="h3 mb-0">Étudiants <span class="text-muted fs-6">({{ students.length }})</span></h1>
      <div class="d-flex gap-2">
        <button class="btn btn-outline-success" (click)="exportXlsx()"><i class="bi bi-file-earmark-excel me-1"></i>Export Excel</button>
        <a class="btn btn-primary" routerLink="/etudiants/nouveau" [queryParams]="filters.intake_id ? { rentree: filters.intake_id } : {}"><i class="bi bi-person-plus me-1"></i>Nouvel étudiant</a>
      </div>
    </div>
    <div class="card border-0 shadow-sm mb-3">
      <div class="card-body row g-2">
        <div class="col-md-4">
          <div class="input-group">
            <span class="input-group-text"><i class="bi bi-search"></i></span>
            <input class="form-control" placeholder="Nom, prénom, passeport, email, téléphone…" [(ngModel)]="filters.q" (ngModelChange)="search$.next()" />
          </div>
        </div>
        <div class="col-6 col-md-2">
          <select class="form-select" [(ngModel)]="filters.intake_id" (ngModelChange)="load()">
            <option [ngValue]="null">Toutes les rentrées</option>
            @for (i of intakes; track i.id) {<option [ngValue]="i.id">{{ i.name }}</option>}
          </select>
        </div>
        <div class="col-6 col-md-2">
          <select class="form-select" [(ngModel)]="filters.visa_status" (ngModelChange)="load()">
            <option [ngValue]="null">Visa : tous</option>
            @for (v of visaList; track v.key) {<option [ngValue]="v.key">{{ v.value.label }}</option>}
          </select>
        </div>
        <div class="col-6 col-md-2">
          <select class="form-select" [(ngModel)]="filters.recognition_status" (ngModelChange)="load()">
            <option [ngValue]="null">Reconnaissance : toutes</option>
            @for (v of recognitionList; track v.key) {<option [ngValue]="v.key">{{ v.value.label }}</option>}
          </select>
        </div>
        <div class="col-6 col-md-2">
          <select class="form-select" [(ngModel)]="filters.german_level" (ngModelChange)="load()">
            <option [ngValue]="null">Allemand : tous</option>
            @for (l of levels; track l) {<option [ngValue]="l">{{ l }}</option>}
          </select>
        </div>
      </div>
    </div>
    <div class="card border-0 shadow-sm">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr><th>Nom</th><th>Rentrée</th><th>Passeport</th><th>Allemand</th><th>Visa</th><th>Départ</th><th style="width: 160px">Documents</th></tr>
          </thead>
          <tbody>
            @for (s of students; track s.id) {
              <tr role="button" (click)="router.navigate(['/etudiants', s.id])">
                <td><span class="fw-semibold">{{ s.last_name }}</span> {{ s.first_name }}<div class="small text-muted">{{ s.email }}</div></td>
                <td>{{ s.intake_name }}</td>
                <td>{{ s.passport_number || '—' }}</td>
                <td>{{ s.german_level || '—' }}</td>
                <td><span class="badge text-bg-{{ visa[s.visa_status].color }}">{{ visa[s.visa_status].label }}</span></td>
                <td>{{ (s.departure_date | date: 'dd/MM/yyyy') || '—' }}</td>
                <td>
                  <div class="progress" style="height: 8px"><div class="progress-bar bg-success" [style.width.%]="s.documents_total ? (100 * s.documents_done!) / s.documents_total : 0"></div></div>
                  <small class="text-muted">{{ s.documents_done }}/{{ s.documents_total }}</small>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="text-center text-muted py-4">Aucun étudiant trouvé.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class StudentListComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  router = inject(Router);
  students: Student[] = [];
  intakes: Intake[] = [];
  filters: { q: string; intake_id: number | null; visa_status: string | null; recognition_status: string | null; german_level: string | null } = { q: '', intake_id: null, visa_status: null, recognition_status: null, german_level: null };
  search$ = new Subject<void>();
  visa = VISA_STATUS;
  visaList = entries(VISA_STATUS);
  recognitionList = entries(RECOGNITION_STATUS);
  levels = GERMAN_LEVELS;

  ngOnInit(): void {
    const r = this.route.snapshot.queryParamMap.get('rentree');
    if (r) this.filters.intake_id = +r;
    this.api.intakes().subscribe((i) => (this.intakes = i));
    this.search$.pipe(debounceTime(300)).subscribe(() => this.load());
    this.load();
  }

  load(): void {
    this.api.students({ ...this.filters }).subscribe((s) => (this.students = s));
  }

  exportXlsx(): void {
    const qs = new URLSearchParams(Object.entries(this.filters).filter(([, v]) => v !== null && v !== '') as [string, string][]).toString();
    this.api.download(`/api/students/export.xlsx?${qs}`, 'etudiants.xlsx').subscribe({ error: (e) => this.toast.error(e) });
  }
}
