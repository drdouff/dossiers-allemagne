import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { DOC_STATUS, RECOGNITION_STATUS, VISA_STATUS, entries } from '../../core/labels';
import { Dashboard, Intake } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, FormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
      <h1 class="h3 mb-0">Tableau de bord</h1>
      <select class="form-select w-auto" [(ngModel)]="intakeId" (ngModelChange)="load()">
        <option [ngValue]="null">Toutes les rentrées</option>
        @for (i of intakes; track i.id) {
          <option [ngValue]="i.id">{{ i.name }}</option>
        }
      </select>
    </div>
    @if (data; as d) {
      <div class="row g-3 mb-4">
        @for (c of cards(d); track c.label) {
          <div class="col-6 col-lg">
            <a class="card text-decoration-none h-100 border-0 shadow-sm" [routerLink]="c.link">
              <div class="card-body d-flex align-items-center">
                <i class="bi {{ c.icon }} fs-2 text-{{ c.color }} me-3"></i>
                <div>
                  <div class="fs-3 fw-bold text-dark">{{ c.value }}</div>
                  <div class="text-muted small">{{ c.label }}</div>
                </div>
              </div>
            </a>
          </div>
        }
      </div>
      <div class="row g-3">
        <div class="col-lg-7">
          <div class="card border-0 shadow-sm h-100">
            <div class="card-header bg-white fw-semibold"><i class="bi bi-bell me-1"></i>Alertes ({{ d.alerts.length }})</div>
            <ul class="list-group list-group-flush overflow-auto" style="max-height: 420px">
              @for (a of d.alerts; track $index) {
                <li class="list-group-item d-flex align-items-center">
                  <i class="bi me-2 text-{{ a.level }}" [class.bi-exclamation-octagon-fill]="a.level === 'danger'" [class.bi-exclamation-triangle-fill]="a.level === 'warning'" [class.bi-info-circle-fill]="a.level === 'info'"></i>
                  <div class="flex-grow-1">
                    <a [routerLink]="['/etudiants', a.student_id]" class="fw-semibold text-decoration-none">{{ a.student_name }}</a>
                    <span class="ms-1">{{ a.message }}</span>
                  </div>
                  @if (a.due_date) {<span class="small text-muted">{{ a.due_date | date: 'dd/MM/yyyy' }}</span>}
                </li>
              } @empty {
                <li class="list-group-item text-muted">Aucune alerte 🎉</li>
              }
            </ul>
          </div>
        </div>
        <div class="col-lg-5">
          <div class="card border-0 shadow-sm mb-3">
            <div class="card-header bg-white fw-semibold">Documents</div>
            <div class="card-body">
              @for (s of docStatus; track s.key) {
                <div class="d-flex justify-content-between mb-1">
                  <span class="badge text-bg-{{ s.value.color }}">{{ s.value.label }}</span>
                  <span class="fw-semibold">{{ d.documents_by_status[s.key] || 0 }}</span>
                </div>
              }
            </div>
          </div>
          <div class="card border-0 shadow-sm mb-3">
            <div class="card-header bg-white fw-semibold">Visa</div>
            <div class="card-body">
              @for (s of visaStatus; track s.key) {
                <div class="d-flex justify-content-between mb-1">
                  <span class="badge text-bg-{{ s.value.color }}">{{ s.value.label }}</span>
                  <span class="fw-semibold">{{ d.visa_by_status[s.key] || 0 }}</span>
                </div>
              }
            </div>
          </div>
          <div class="card border-0 shadow-sm mb-3">
            <div class="card-header bg-white fw-semibold">Reconnaissance du diplôme</div>
            <div class="card-body">
              @for (s of recognition; track s.key) {
                <div class="d-flex justify-content-between mb-1">
                  <span class="badge text-bg-{{ s.value.color }}">{{ s.value.label }}</span>
                  <span class="fw-semibold">{{ d.recognition_by_status[s.key] || 0 }}</span>
                </div>
              }
            </div>
          </div>
          <div class="card border-0 shadow-sm mb-3">
            <div class="card-header bg-white fw-semibold">Niveau d'allemand</div>
            <div class="card-body d-flex flex-wrap gap-2">
              @for (l of levels(d); track l.key) {
                <span class="badge text-bg-light border">{{ l.key }} : {{ l.value }}</span>
              } @empty {
                <span class="text-muted small">Aucun étudiant</span>
              }
            </div>
          </div>
          <div class="card border-0 shadow-sm">
            <div class="card-header bg-white fw-semibold">Prochains départs</div>
            <ul class="list-group list-group-flush">
              @for (s of d.upcoming_departures; track s.id) {
                <li class="list-group-item d-flex justify-content-between">
                  <a [routerLink]="['/etudiants', s.id]" class="text-decoration-none">{{ s.last_name }} {{ s.first_name }}</a>
                  <span class="small">{{ s.departure_date | date: 'dd/MM/yyyy' }}</span>
                </li>
              } @empty {
                <li class="list-group-item text-muted small">Aucun départ planifié</li>
              }
            </ul>
          </div>
        </div>
      </div>
    } @else {
      <div class="text-center py-5"><span class="spinner-border"></span></div>
    }
  `,
})
export class DashboardComponent implements OnInit {
  private api = inject(ApiService);
  data: Dashboard | null = null;
  intakes: Intake[] = [];
  intakeId: number | null = null;
  docStatus = entries(DOC_STATUS);
  visaStatus = entries(VISA_STATUS);
  recognition = entries(RECOGNITION_STATUS);

  ngOnInit(): void {
    this.api.intakes().subscribe((i) => (this.intakes = i));
    this.load();
  }

  load(): void {
    this.api.dashboard(this.intakeId).subscribe((d) => (this.data = d));
  }

  levels(d: Dashboard) {
    return entries(d.german_levels).sort((a, b) => a.key.localeCompare(b.key));
  }

  cards(d: Dashboard) {
    const totalDocs = Object.values(d.documents_by_status).reduce((a, b) => a + b, 0);
    const done = totalDocs - (d.documents_by_status['a_remplir'] || 0);
    return [
      { label: `Rentrées (${d.open_intakes} ouvertes)`, value: d.intakes, icon: 'bi-calendar-event', color: 'primary', link: '/rentrees' },
      { label: 'Étudiants', value: d.students, icon: 'bi-mortarboard', color: 'success', link: '/etudiants' },
      { label: 'Documents remplis', value: `${done}/${totalDocs}`, icon: 'bi-file-earmark-check', color: 'info', link: '/etudiants' },
      { label: 'Écoles', value: d.schools, icon: 'bi-building', color: 'warning', link: '/ecoles' },
      { label: 'Modèles PDF', value: d.templates, icon: 'bi-file-earmark-pdf', color: 'danger', link: '/modeles' },
    ];
  }
}
