import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Alert, Deadline } from '../../core/models';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-deadline-list',
  standalone: true,
  imports: [RouterLink, DatePipe, FormsModule],
  template: `
    <h1 class="h3 mb-3">Échéances & alertes</h1>
    <div class="row g-3">
      <div class="col-lg-6">
        <div class="card border-0 shadow-sm">
          <div class="card-header bg-white d-flex justify-content-between align-items-center">
            <span class="fw-semibold"><i class="bi bi-alarm me-1"></i>Échéances</span>
            <div class="form-check form-switch small mb-0">
              <input class="form-check-input" type="checkbox" id="done" [(ngModel)]="includeDone" (ngModelChange)="load()" />
              <label class="form-check-label" for="done">Afficher terminées</label>
            </div>
          </div>
          <ul class="list-group list-group-flush">
            @for (d of deadlines; track d.id) {
              <li class="list-group-item d-flex align-items-center">
                <input class="form-check-input me-2" type="checkbox" [checked]="d.done" (change)="toggle(d)" />
                <div class="flex-grow-1">
                  <span [class.text-decoration-line-through]="d.done" [class.text-danger]="!d.done && isPast(d.due_date)">{{ d.title }}</span>
                  <a class="small ms-1 text-decoration-none" [routerLink]="['/etudiants', d.student_id]">{{ d.student_name }}</a>
                </div>
                <span class="small text-muted">{{ d.due_date | date: 'dd/MM/yyyy' }}</span>
              </li>
            } @empty {
              <li class="list-group-item text-muted">Aucune échéance. Ajoutez-en depuis la fiche d'un étudiant.</li>
            }
          </ul>
        </div>
      </div>
      <div class="col-lg-6">
        <div class="card border-0 shadow-sm">
          <div class="card-header bg-white fw-semibold"><i class="bi bi-bell me-1"></i>Alertes automatiques ({{ alerts.length }})</div>
          <ul class="list-group list-group-flush">
            @for (a of alerts; track $index) {
              <li class="list-group-item d-flex align-items-center">
                <span class="badge text-bg-{{ a.level }} me-2">{{ a.kind }}</span>
                <div class="flex-grow-1">
                  <a [routerLink]="['/etudiants', a.student_id]" class="fw-semibold text-decoration-none">{{ a.student_name }}</a> {{ a.message }}
                </div>
                @if (a.due_date) {<span class="small text-muted">{{ a.due_date | date: 'dd/MM/yyyy' }}</span>}
              </li>
            } @empty {
              <li class="list-group-item text-muted">Aucune alerte.</li>
            }
          </ul>
        </div>
      </div>
    </div>
  `,
})
export class DeadlineListComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  deadlines: Deadline[] = [];
  alerts: Alert[] = [];
  includeDone = false;

  ngOnInit(): void {
    this.load();
    this.api.alerts().subscribe((a) => (this.alerts = a));
  }

  load(): void {
    this.api.allDeadlines(this.includeDone).subscribe((d) => (this.deadlines = d));
  }

  toggle(d: Deadline): void {
    this.api.updateDeadline(d.student_id, d.id, { done: !d.done }).subscribe({ next: (r) => (d.done = r.done), error: (e) => this.toast.error(e) });
  }

  isPast(date: string): boolean {
    return date < new Date().toISOString().slice(0, 10);
  }
}
