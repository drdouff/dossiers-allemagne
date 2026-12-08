import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuditEntry } from '../../core/models';

@Component({
  selector: 'app-audit-list',
  standalone: true,
  imports: [DatePipe, RouterLink, FormsModule],
  template: `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h1 class="h3 mb-0">Historique des modifications</h1>
      <input class="form-control w-auto" placeholder="Filtrer…" [(ngModel)]="filter" />
    </div>
    <div class="card border-0 shadow-sm">
      <div class="table-responsive">
        <table class="table table-sm align-middle mb-0">
          <thead class="table-light"><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Élément</th><th>Détails</th></tr></thead>
          <tbody>
            @for (h of filtered(); track h.id) {
              <tr>
                <td class="small text-nowrap">{{ h.created_at + 'Z' | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td>{{ h.user_name || 'Système' }}</td>
                <td><span class="badge text-bg-light border">{{ h.action }}</span></td>
                <td>
                  {{ h.entity_type }}
                  @if (h.student_id) {<a class="small ms-1" [routerLink]="['/etudiants', h.student_id]">voir l'étudiant</a>}
                </td>
                <td class="small text-muted">{{ h.details }}</td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="text-center text-muted py-4">Aucune entrée.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class AuditListComponent implements OnInit {
  private api = inject(ApiService);
  entries: AuditEntry[] = [];
  filter = '';

  ngOnInit(): void {
    this.api.audit(500).subscribe((e) => (this.entries = e));
  }

  filtered(): AuditEntry[] {
    const q = this.filter.toLowerCase().trim();
    if (!q) return this.entries;
    return this.entries.filter((e) => [e.user_name, e.action, e.entity_type, e.details].some((v) => (v || '').toLowerCase().includes(q)));
  }
}
