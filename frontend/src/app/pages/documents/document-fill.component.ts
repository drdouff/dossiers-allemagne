import { DatePipe } from '@angular/common';
import { Component, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { DOC_STATUS, entries } from '../../core/labels';
import { DocumentFieldValue, StudentDocumentDetail, StudentField } from '../../core/models';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-document-fill',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe],
  template: `
    @if (doc; as d) {
      <nav class="small mb-2"><a routerLink="/etudiants">Étudiants</a> / <a [routerLink]="['/etudiants', d.student_id]">{{ d.student_name }}</a> / {{ d.template_name }}</nav>
      <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h1 class="h4 mb-0"><i class="bi bi-file-earmark-pdf text-danger me-1"></i>{{ d.template_name }} — {{ d.student_name }}</h1>
        <div class="d-flex gap-2 align-items-center">
          <select class="form-select" style="width: 150px" [(ngModel)]="status">
            @for (s of statusList; track s.key) {<option [value]="s.key">{{ s.value.label }}</option>}
          </select>
          <button class="btn btn-outline-secondary" (click)="download()"><i class="bi bi-download me-1"></i>Télécharger</button>
          <button class="btn btn-primary" (click)="save()" [disabled]="saving">
            @if (saving) {<span class="spinner-border spinner-border-sm me-1"></span>} @else {<i class="bi bi-save me-1"></i>}Enregistrer
          </button>
        </div>
      </div>
      <div class="row g-3">
        <div class="col-lg-5">
          <div class="card border-0 shadow-sm">
            <div class="card-header bg-white d-flex justify-content-between align-items-center">
              <span class="fw-semibold">Champs ({{ d.fields.length }})</span>
              <button class="btn btn-sm btn-link text-danger" (click)="reset()" title="Revenir aux informations de l'étudiant">Réinitialiser</button>
            </div>
            <div class="card-body overflow-auto" style="max-height: 72vh">
              @if (d.uses_employers.length) {
                <div class="border rounded p-2 mb-3 bg-light">
                  <div class="small fw-semibold mb-2"><i class="bi bi-building me-1"></i>{{ d.school_name || 'Aucune école attribuée à l’étudiant' }}</div>
                  @if (!d.school_id) {
                    <div class="small text-danger">Attribuez une école à l'étudiant pour remplir les informations employeur.</div>
                  } @else {
                    @for (n of d.uses_employers; track n) {
                      <div class="input-group input-group-sm mb-1">
                        <span class="input-group-text" style="width: 110px">Employeur {{ n }}</span>
                        <select class="form-select" [ngModel]="n === 1 ? d.employer1_id : d.employer2_id" (ngModelChange)="setEmployer(n, $event)">
                          <option [ngValue]="null">— aucun —</option>
                          @for (e of d.employers; track e.id) {<option [ngValue]="e.id">{{ e.last_name }} {{ e.first_name }}@if (e.position) { · {{ e.position }}}</option>}
                        </select>
                      </div>
                    }
                    @if (!d.employers.length) {
                      <div class="small text-danger">Cette école n'a aucun employeur. <a [routerLink]="['/ecoles', d.school_id]">Ajoutez-en</a>.</div>
                    }
                  }
                </div>
              }
              @if (!d.fields.length) {
                <div class="alert alert-warning small">
                  Ce modèle n'a aucun champ. <a [routerLink]="['/modeles', d.template_id]">Configurez les zones à remplir</a> sur le modèle.
                </div>
              }
              @for (f of d.fields; track f.field_id) {
                <div class="mb-3">
                  <label class="form-label small mb-1 d-flex justify-content-between">
                    <span class="fw-semibold">{{ f.label || f.name }}<span class="text-muted fw-normal"> · p.{{ f.page + 1 }}</span></span>
                    @if (f.mapping) {
                      <span class="badge text-bg-light border" title="Rempli automatiquement depuis la fiche étudiant"><i class="bi bi-link-45deg"></i>{{ mappingLabel(f.mapping) }}</span>
                    }
                  </label>
                  @switch (f.field_type) {
                    @case ('checkbox') {
                      <div class="form-check form-switch">
                        <input class="form-check-input" type="checkbox" [checked]="isChecked(f.field_id)" (change)="setChecked(f.field_id, $any($event.target).checked)" />
                        <span class="small">{{ isChecked(f.field_id) ? 'Coché' : 'Non coché' }}</span>
                      </div>
                    }
                    @case ('radio') {
                      <select class="form-select form-select-sm" [(ngModel)]="values[f.field_id]" (ngModelChange)="dirty.add(f.field_id)">
                        <option value="">—</option>
                        @for (o of f.options; track o) {<option [value]="o.replace('/', '')">{{ o.replace('/', '') }}</option>}
                      </select>
                    }
                    @case ('choice') {
                      <select class="form-select form-select-sm" [(ngModel)]="values[f.field_id]" (ngModelChange)="dirty.add(f.field_id)">
                        <option value="">—</option>
                        @for (o of f.options; track o) {<option [value]="o">{{ o }}</option>}
                      </select>
                    }
                    @case ('multiline') {
                      <textarea class="form-control form-control-sm" rows="3" [(ngModel)]="values[f.field_id]" (ngModelChange)="dirty.add(f.field_id)"></textarea>
                    }
                    @default {
                      <input class="form-control form-control-sm" [(ngModel)]="values[f.field_id]" (ngModelChange)="dirty.add(f.field_id)" />
                    }
                  }
                  @if (f.overridden) {<div class="form-text text-warning"><i class="bi bi-pencil"></i> Valeur modifiée manuellement</div>}
                </div>
              }
              <label class="form-label small fw-semibold">Notes internes</label>
              <textarea class="form-control form-control-sm" rows="2" [(ngModel)]="notes"></textarea>
            </div>
          </div>
        </div>
        <div class="col-lg-7">
          <div class="card border-0 shadow-sm">
            <div class="card-header bg-white d-flex justify-content-between align-items-center">
              <span class="fw-semibold">Aperçu du PDF rempli</span>
              <button class="btn btn-sm btn-outline-secondary" (click)="refreshPreview()"><i class="bi bi-arrow-clockwise"></i> Actualiser</button>
            </div>
            @if (previewUrl) {
              <iframe [src]="previewUrl" class="w-100 border-0" style="height: 72vh"></iframe>
            } @else {
              <div class="text-center py-5"><span class="spinner-border"></span></div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class DocumentFillComponent implements OnInit, OnDestroy {
  @Input() id!: string;
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private sanitizer = inject(DomSanitizer);
  doc: StudentDocumentDetail | null = null;
  values: Record<number, string> = {};
  dirty = new Set<number>();
  status = 'a_remplir';
  notes = '';
  saving = false;
  previewUrl: SafeResourceUrl | null = null;
  private objectUrl: string | null = null;
  statusList = entries(DOC_STATUS);
  studentFields: Record<string, string> = {};

  ngOnInit(): void {
    this.api.studentFields().subscribe((f: StudentField[]) => f.forEach((x) => (this.studentFields[x.key] = x.label)));
    this.api.document(+this.id).subscribe((d) => this.apply(d));
  }

  ngOnDestroy(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
  }

  apply(d: StudentDocumentDetail): void {
    this.doc = d;
    this.status = d.status;
    this.notes = d.notes || '';
    this.values = {};
    this.dirty.clear();
    d.fields.forEach((f: DocumentFieldValue) => (this.values[f.field_id] = f.value));
    this.refreshPreview();
  }

  mappingLabel(key: string): string {
    return this.studentFields[key] || key;
  }

  isChecked(id: number): boolean {
    return ['1', 'true', 'oui', 'yes', 'x', 'on', 'ja'].includes((this.values[id] || '').toLowerCase());
  }

  setChecked(id: number, checked: boolean): void {
    this.values[id] = checked ? 'true' : 'false';
    this.dirty.add(id);
  }

  refreshPreview(): void {
    this.api.blob(`/api/documents/${this.id}/pdf`).subscribe({
      next: (b) => {
        if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
        this.objectUrl = URL.createObjectURL(b);
        this.previewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
      },
      error: (e) => this.toast.error(e),
    });
  }

  save(): void {
    if (!this.doc) return;
    const values: Record<string, string> = {};
    this.dirty.forEach((id) => (values[id] = this.values[id] ?? ''));
    const body: { status: string; notes: string; values?: Record<string, string> } = { status: this.status, notes: this.notes };
    if (this.dirty.size) body.values = values;
    this.saving = true;
    this.api.updateDocument(this.doc.id, body).subscribe({
      next: (d) => {
        this.saving = false;
        this.apply(d);
        this.toast.show('Document enregistré');
      },
      error: (e) => ((this.saving = false), this.toast.error(e)),
    });
  }

  setEmployer(slot: number, id: number | null): void {
    if (this.dirty.size && !confirm('Changer d’employeur enregistre aussi les modifications en cours. Continuer ?')) return;
    const values: Record<string, string> = {};
    this.dirty.forEach((fid) => (values[fid] = this.values[fid] ?? ''));
    const body = { [slot === 1 ? 'employer1_id' : 'employer2_id']: id, ...(this.dirty.size ? { values } : {}) };
    this.api.updateDocument(+this.id, body).subscribe({ next: (d) => (this.apply(d), this.toast.show('Employeur mis à jour')), error: (e) => this.toast.error(e) });
  }

  reset(): void {
    if (!confirm('Effacer les valeurs saisies manuellement et revenir aux informations de la fiche étudiant ?')) return;
    this.api.resetDocument(+this.id).subscribe({ next: (d) => this.apply(d), error: (e) => this.toast.error(e) });
  }

  download(): void {
    this.api.download(`/api/documents/${this.id}/pdf?download=true`, 'document.pdf').subscribe({ error: (e) => this.toast.error(e) });
  }
}
