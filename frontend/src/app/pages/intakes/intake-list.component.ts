import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Intake } from '../../core/models';
import { IntakeFormComponent } from './intake-form.component';

@Component({
  selector: 'app-intake-list',
  standalone: true,
  imports: [RouterLink, DatePipe, IntakeFormComponent],
  template: `
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h1 class="h3 mb-0">Rentrées</h1>
      <button class="btn btn-primary" (click)="showForm = true"><i class="bi bi-plus-lg me-1"></i>Nouvelle rentrée</button>
    </div>
    <div class="row g-3">
      @for (i of intakes; track i.id) {
        <div class="col-md-6 col-xl-4">
          <a class="card border-0 shadow-sm h-100 text-decoration-none text-dark" [routerLink]="['/rentrees', i.id]">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-start mb-2">
                <h5 class="card-title mb-0">{{ i.name }}</h5>
                <span class="badge" [class.text-bg-success]="i.status === 'ouverte'" [class.text-bg-secondary]="i.status !== 'ouverte'">
                  {{ i.status === 'ouverte' ? 'Ouverte' : 'Clôturée' }}
                </span>
              </div>
              <div class="text-muted small mb-3">
                {{ i.year }}@if (i.start_date) { · début {{ i.start_date | date: 'dd/MM/yyyy' }}}
              </div>
              <div class="d-flex gap-3 small mb-2">
                <span><i class="bi bi-mortarboard me-1"></i>{{ i.student_count }} étudiant(s)</span>
                <span><i class="bi bi-file-earmark-pdf me-1"></i>{{ i.templates.length }} document(s)</span>
              </div>
              <div class="progress" style="height: 8px" [title]="i.documents_done + '/' + i.documents_total + ' documents remplis'">
                <div class="progress-bar bg-success" [style.width.%]="pct(i)"></div>
              </div>
              <div class="small text-muted mt-1">{{ i.documents_done }}/{{ i.documents_total }} documents remplis</div>
            </div>
          </a>
        </div>
      } @empty {
        <div class="col-12"><div class="alert alert-info">Aucune rentrée. Créez la première !</div></div>
      }
    </div>
    @if (showForm) {
      <app-intake-form (closed)="showForm = false" (saved)="onSaved($event)" />
    }
  `,
})
export class IntakeListComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  intakes: Intake[] = [];
  showForm = false;

  ngOnInit(): void {
    this.api.intakes().subscribe((i) => (this.intakes = i));
  }

  pct(i: Intake): number {
    return i.documents_total ? Math.round((100 * i.documents_done) / i.documents_total) : 0;
  }

  onSaved(i: Intake): void {
    this.showForm = false;
    this.router.navigate(['/rentrees', i.id]);
  }
}
