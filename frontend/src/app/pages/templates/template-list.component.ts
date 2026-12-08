import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { DocTemplate } from '../../core/models';
import { ToastService } from '../../core/toast.service';

export const KIND_LABELS: Record<string, { label: string; color: string; hint: string }> = {
  acroform: { label: 'Formulaire remplissable', color: 'success', hint: 'Champs détectés automatiquement' },
  flat: { label: 'PDF plat / scanné', color: 'warning', hint: 'Zones de texte à placer manuellement' },
  mixed: { label: 'Mixte', color: 'info', hint: 'Champs détectés + zones ajoutées' },
};

@Component({
  selector: 'app-template-list',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe],
  template: `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h1 class="h3 mb-0">Modèles PDF</h1>
    </div>
    <div class="card border-0 shadow-sm mb-4">
      <div class="card-header bg-white fw-semibold"><i class="bi bi-cloud-upload me-1"></i>Importer un PDF vierge</div>
      <form class="card-body row g-2 align-items-end" (ngSubmit)="upload()">
        <div class="col-md-4">
          <label class="form-label small">Fichier PDF *</label>
          <input class="form-control" type="file" accept="application/pdf,.pdf" (change)="onFile($event)" />
        </div>
        <div class="col-md-3">
          <label class="form-label small">Nom du document *</label>
          <input class="form-control" name="name" [(ngModel)]="name" placeholder="ex. Demande de visa national" />
        </div>
        <div class="col-md-3">
          <label class="form-label small">Description</label>
          <input class="form-control" name="description" [(ngModel)]="description" />
        </div>
        <div class="col-md-2">
          <button class="btn btn-primary w-100" [disabled]="!file || !name || uploading">
            @if (uploading) {<span class="spinner-border spinner-border-sm me-1"></span>}Importer
          </button>
        </div>
        <div class="col-12 form-text">
          Les PDF remplissables sont analysés automatiquement (champs + correspondance avec la fiche étudiant). Pour les PDF plats ou scannés, vous placerez les zones de texte vous-même.
        </div>
      </form>
    </div>
    <div class="card border-0 shadow-sm">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light"><tr><th>Nom</th><th>Type</th><th>Pages</th><th>Champs liés</th><th>Importé le</th><th></th></tr></thead>
          <tbody>
            @for (t of templates; track t.id) {
              <tr role="button" (click)="router.navigate(['/modeles', t.id])">
                <td><i class="bi bi-file-earmark-pdf text-danger me-1"></i><span class="fw-semibold">{{ t.name }}</span><div class="small text-muted">{{ t.description || t.original_filename }}</div></td>
                <td><span class="badge text-bg-{{ kinds[t.kind].color }}">{{ kinds[t.kind].label }}</span></td>
                <td>{{ t.page_count }}</td>
                <td>
                  {{ t.mapped_count }}/{{ t.field_count }}
                  @if (!t.field_count) {<span class="badge text-bg-danger ms-1">à configurer</span>}
                </td>
                <td class="small text-muted">{{ t.created_at + 'Z' | date: 'dd/MM/yyyy' }}</td>
                <td class="text-end"><i class="bi bi-chevron-right"></i></td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="text-center text-muted py-4">Aucun modèle importé.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class TemplateListComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  router = inject(Router);
  templates: DocTemplate[] = [];
  kinds = KIND_LABELS;
  file: File | null = null;
  name = '';
  description = '';
  uploading = false;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.templates().subscribe((t) => (this.templates = t));
  }

  onFile(e: Event): void {
    this.file = (e.target as HTMLInputElement).files?.[0] ?? null;
    if (this.file && !this.name) this.name = this.file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
  }

  upload(): void {
    if (!this.file) return;
    this.uploading = true;
    this.api.uploadTemplate(this.file, this.name, this.description).subscribe({
      next: (t) => {
        this.toast.show(t.field_count ? `${t.field_count} champ(s) détecté(s), ${t.mapped_count} lié(s) automatiquement` : 'PDF plat importé : placez les zones à remplir');
        this.router.navigate(['/modeles', t.id]);
      },
      error: (e) => ((this.uploading = false), this.toast.error(e)),
    });
  }
}
