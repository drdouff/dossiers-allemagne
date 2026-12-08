import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { DocTemplate, Intake, School } from '../../core/models';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-intake-form',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="modal d-block" tabindex="-1" style="background: rgba(0,0,0,.4)">
      <div class="modal-dialog modal-lg modal-dialog-scrollable">
        <form class="modal-content" (ngSubmit)="save()" #f="ngForm">
          <div class="modal-header">
            <h5 class="modal-title">{{ intake ? 'Modifier la rentrée' : 'Nouvelle rentrée' }}</h5>
            <button type="button" class="btn-close" (click)="closed.emit()"></button>
          </div>
          <div class="modal-body">
            <div class="row g-3">
              <div class="col-md-8">
                <label class="form-label">Nom *</label>
                <input class="form-control" name="name" [(ngModel)]="model.name" required placeholder="ex. Rentrée Septembre 2027" />
              </div>
              <div class="col-md-4">
                <label class="form-label">Année *</label>
                <input class="form-control" type="number" name="year" [(ngModel)]="model.year" required />
              </div>
              <div class="col-md-6">
                <label class="form-label">Date de début</label>
                <input class="form-control" type="date" name="start_date" [(ngModel)]="model.start_date" />
              </div>
              <div class="col-md-6">
                <label class="form-label">Statut</label>
                <select class="form-select" name="status" [(ngModel)]="model.status">
                  <option value="ouverte">Ouverte</option>
                  <option value="cloturee">Clôturée</option>
                </select>
              </div>
              <div class="col-12">
                <label class="form-label">Description</label>
                <textarea class="form-control" rows="2" name="description" [(ngModel)]="model.description"></textarea>
              </div>
              <div class="col-12">
                <label class="form-label">Écoles partenaires de cette rentrée</label>
                <div class="form-text mb-2">Chaque étudiant de la rentrée sera rattaché à l'une de ces écoles (employeur).</div>
                <div class="row">
                  @for (s of schools; track s.id) {
                    <div class="col-md-6 form-check ps-5">
                      <input class="form-check-input" type="checkbox" [id]="'s' + s.id" [checked]="selectedSchools.has(s.id)" (change)="toggleSchool(s.id)" />
                      <label class="form-check-label" [for]="'s' + s.id">{{ s.name }}@if (s.city) {<span class="text-muted"> · {{ s.city }}</span>}</label>
                    </div>
                  } @empty {
                    <div class="text-muted small">Aucune école. Ajoutez-en depuis « Écoles & employeurs ».</div>
                  }
                </div>
              </div>
              <div class="col-12">
                <label class="form-label">Documents à remplir pour cette rentrée</label>
                <div class="form-text mb-2">Ces documents seront ajoutés automatiquement à chaque étudiant de la rentrée.</div>
                @for (t of templates; track t.id) {
                  <div class="form-check">
                    <input class="form-check-input" type="checkbox" [id]="'t' + t.id" [checked]="selected.has(t.id)" (change)="toggle(t.id)" />
                    <label class="form-check-label" [for]="'t' + t.id">{{ t.name }}</label>
                  </div>
                } @empty {
                  <div class="text-muted small">Aucun modèle PDF. Importez-en depuis « Modèles PDF ».</div>
                }
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" (click)="closed.emit()">Annuler</button>
            <button class="btn btn-primary" [disabled]="f.invalid || saving">Enregistrer</button>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class IntakeFormComponent implements OnInit {
  @Input() intake: Intake | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<Intake>();
  private api = inject(ApiService);
  private toast = inject(ToastService);
  templates: DocTemplate[] = [];
  selected = new Set<number>();
  schools: School[] = [];
  selectedSchools = new Set<number>();
  saving = false;
  model: Partial<Intake> = { name: '', year: new Date().getFullYear(), status: 'ouverte', start_date: null, description: '' };

  ngOnInit(): void {
    this.api.templates().subscribe((t) => (this.templates = t));
    this.api.schools().subscribe((s) => (this.schools = s));
    if (this.intake) {
      const { name, year, status, start_date, description } = this.intake;
      this.model = { name, year, status, start_date, description };
      this.intake.templates.forEach((t) => this.selected.add(t.id));
      this.intake.schools.forEach((s) => this.selectedSchools.add(s.id));
    }
  }

  toggle(id: number): void {
    this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id);
  }

  toggleSchool(id: number): void {
    this.selectedSchools.has(id) ? this.selectedSchools.delete(id) : this.selectedSchools.add(id);
  }

  save(): void {
    this.saving = true;
    const body = { ...this.model, start_date: this.model.start_date || null, template_ids: [...this.selected], school_ids: [...this.selectedSchools] };
    const req = this.intake ? this.api.updateIntake(this.intake.id, body) : this.api.createIntake(body);
    req.subscribe({
      next: (i) => {
        this.toast.show('Rentrée enregistrée');
        this.saved.emit(i);
      },
      error: (e) => {
        this.saving = false;
        this.toast.error(e);
      },
    });
  }
}
