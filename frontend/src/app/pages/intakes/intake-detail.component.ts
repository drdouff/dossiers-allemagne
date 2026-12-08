import { DatePipe } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { RECOGNITION_STATUS, VISA_STATUS } from '../../core/labels';
import { Intake, Student } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IntakeFormComponent } from './intake-form.component';

@Component({
  selector: 'app-intake-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, IntakeFormComponent],
  template: `
    @if (intake; as i) {
      <nav class="small mb-2"><a routerLink="/rentrees">Rentrées</a> / {{ i.name }}</nav>
      <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h1 class="h3 mb-0">{{ i.name }}</h1>
          <div class="text-muted small">{{ i.year }}@if (i.start_date) { · début {{ i.start_date | date: 'dd/MM/yyyy' }}} · {{ i.status === 'ouverte' ? 'Ouverte' : 'Clôturée' }}</div>
        </div>
        <div class="d-flex flex-wrap gap-2">
          <a class="btn btn-primary" [routerLink]="['/etudiants/nouveau']" [queryParams]="{ rentree: i.id }"><i class="bi bi-person-plus me-1"></i>Ajouter un étudiant</a>
          <button class="btn btn-outline-success" (click)="exportXlsx()"><i class="bi bi-file-earmark-excel me-1"></i>Export Excel</button>
          <button class="btn btn-outline-secondary" (click)="showForm = true"><i class="bi bi-pencil me-1"></i>Modifier</button>
          @if (auth.isAdmin()) {
            <button class="btn btn-outline-danger" (click)="remove()"><i class="bi bi-trash"></i></button>
          }
        </div>
      </div>
      @if (i.description) {<p class="text-muted">{{ i.description }}</p>}
      <div class="card border-0 shadow-sm mb-3">
        <div class="card-body py-2 border-bottom">
          <span class="fw-semibold me-2">Écoles :</span>
          @for (s of i.schools; track s.id) {
            <a class="badge text-bg-light border text-decoration-none me-1" [routerLink]="['/ecoles', s.id]"><i class="bi bi-building text-primary me-1"></i>{{ s.name }}</a>
          } @empty {
            <span class="text-muted small">aucune — cliquez sur « Modifier » pour en associer</span>
          }
        </div>
        <div class="card-body py-2">
          <span class="fw-semibold me-2">Documents de la rentrée :</span>
          @for (t of i.templates; track t.id) {
            <a class="badge text-bg-light border text-decoration-none me-1" [routerLink]="['/modeles', t.id]"><i class="bi bi-file-earmark-pdf text-danger me-1"></i>{{ t.name }}</a>
          } @empty {
            <span class="text-muted small">aucun — cliquez sur « Modifier » pour en associer</span>
          }
        </div>
      </div>
      <div class="card border-0 shadow-sm">
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light">
              <tr><th>Nom</th><th>Passeport</th><th>Allemand</th><th>Reconnaissance</th><th>Visa</th><th>Départ</th><th style="width: 180px">Documents</th></tr>
            </thead>
            <tbody>
              @for (s of students; track s.id) {
                <tr role="button" (click)="router.navigate(['/etudiants', s.id])">
                  <td class="fw-semibold">{{ s.last_name }} {{ s.first_name }}</td>
                  <td>{{ s.passport_number || '—' }}</td>
                  <td>{{ s.german_level || '—' }}</td>
                  <td><span class="badge text-bg-{{ recognition[s.recognition_status].color }}">{{ recognition[s.recognition_status].label }}</span></td>
                  <td><span class="badge text-bg-{{ visa[s.visa_status].color }}">{{ visa[s.visa_status].label }}</span></td>
                  <td>{{ (s.departure_date | date: 'dd/MM/yyyy') || '—' }}</td>
                  <td>
                    <div class="progress" style="height: 8px"><div class="progress-bar bg-success" [style.width.%]="s.documents_total ? (100 * s.documents_done!) / s.documents_total : 0"></div></div>
                    <small class="text-muted">{{ s.documents_done }}/{{ s.documents_total }}</small>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="text-muted text-center py-4">Aucun étudiant dans cette rentrée.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      @if (showForm) {
        <app-intake-form [intake]="i" (closed)="showForm = false" (saved)="onSaved($event)" />
      }
    }
  `,
})
export class IntakeDetailComponent implements OnInit {
  @Input() id!: string;
  private api = inject(ApiService);
  private toast = inject(ToastService);
  router = inject(Router);
  auth = inject(AuthService);
  intake: Intake | null = null;
  students: Student[] = [];
  showForm = false;
  visa = VISA_STATUS;
  recognition = RECOGNITION_STATUS;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.intake(+this.id).subscribe((i) => (this.intake = i));
    this.api.students({ intake_id: this.id }).subscribe((s) => (this.students = s));
  }

  onSaved(_: Intake): void {
    this.showForm = false;
    this.load();
  }

  exportXlsx(): void {
    this.api.download(`/api/intakes/${this.id}/export.xlsx`, 'etudiants.xlsx').subscribe({ error: (e) => this.toast.error(e) });
  }

  remove(): void {
    if (!confirm('Supprimer cette rentrée et TOUS ses étudiants et documents ?')) return;
    this.api.deleteIntake(+this.id).subscribe({
      next: () => {
        this.toast.show('Rentrée supprimée');
        this.router.navigate(['/rentrees']);
      },
      error: (e) => this.toast.error(e),
    });
  }
}
