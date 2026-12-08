import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { School } from '../../core/models';

@Component({
  selector: 'app-school-list',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h1 class="h3 mb-0">Écoles & employeurs</h1>
      <a class="btn btn-primary" routerLink="/ecoles/nouveau"><i class="bi bi-plus-lg me-1"></i>Nouvelle école</a>
    </div>
    <div class="card border-0 shadow-sm">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light"><tr><th>École</th><th>Ville</th><th>Directeur</th><th>Employeurs</th><th>Rentrées</th><th>Étudiants</th><th></th></tr></thead>
          <tbody>
            @for (s of schools; track s.id) {
              <tr role="button" (click)="router.navigate(['/ecoles', s.id])">
                <td><span class="fw-semibold">{{ s.name }}</span>@if (s.legal_name && s.legal_name !== s.name) {<div class="small text-muted">{{ s.legal_name }}</div>}</td>
                <td>{{ s.city }}</td>
                <td>{{ join([s.director_title, s.director_first_name, s.director_last_name], ' ') }}</td>
                <td>
                  @for (e of s.employers; track e.id) {<span class="badge text-bg-light border me-1">{{ e.last_name }} {{ e.first_name }}</span>}
                  @if (!s.employers.length) {<span class="badge text-bg-warning">aucun</span>}
                </td>
                <td class="small">{{ s.intakes?.join(', ') }}</td>
                <td>{{ s.student_count }}</td>
                <td class="text-end"><i class="bi bi-chevron-right"></i></td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="text-center text-muted py-4">Aucune école. Créez les écoles partenaires avec leur directeur et leurs employeurs.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class SchoolListComponent implements OnInit {
  private api = inject(ApiService);
  router = inject(Router);
  schools: School[] = [];

  join(parts: (string | null | undefined)[], sep: string): string {
    return parts.filter(Boolean).join(sep);
  }

  ngOnInit(): void {
    this.api.schools().subscribe((s) => (this.schools = s));
  }
}
