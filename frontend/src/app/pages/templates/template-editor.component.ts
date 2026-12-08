import { Component, ElementRef, Input, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FIELD_TYPES, entries } from '../../core/labels';
import { DocTemplate, StudentField, TemplateField } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { KIND_LABELS } from './template-list.component';

interface DragState {
  mode: 'draw' | 'move' | 'resize';
  startX: number;
  startY: number;
  field?: TemplateField;
  orig?: { x: number; y: number; width: number; height: number };
}

@Component({
  selector: 'app-template-editor',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    @if (template; as t) {
      <nav class="small mb-2"><a routerLink="/modeles">Modèles PDF</a> / {{ t.name }}</nav>
      <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div class="d-flex align-items-center gap-2">
          <input class="form-control form-control-lg fw-semibold" style="max-width: 420px" [(ngModel)]="t.name" (change)="rename()" />
          <span class="badge text-bg-{{ kinds[t.kind].color }}">{{ kinds[t.kind].label }}</span>
        </div>
        <div class="d-flex gap-2">
          <button class="btn btn-outline-secondary" (click)="downloadOriginal()"><i class="bi bi-download me-1"></i>PDF vierge</button>
          @if (auth.isAdmin()) {
            <button class="btn btn-outline-danger" (click)="remove()"><i class="bi bi-trash"></i></button>
          }
        </div>
      </div>
      <div class="alert alert-info small py-2">
        <i class="bi bi-info-circle me-1"></i>
        Liez chaque champ à une information de la fiche étudiant : il sera rempli automatiquement pour tous les étudiants.
        Pour un PDF plat, activez <strong>« Ajouter une zone »</strong> puis dessinez un rectangle sur la page à l'endroit où le texte doit apparaître.
      </div>
      <div class="row g-3">
        <div class="col-xl-7">
          <div class="card border-0 shadow-sm">
            <div class="card-header bg-white d-flex flex-wrap align-items-center gap-2">
              <div class="btn-group btn-group-sm">
                <button class="btn btn-outline-secondary" [disabled]="page === 0" (click)="goPage(page - 1)"><i class="bi bi-chevron-left"></i></button>
                <span class="btn btn-outline-secondary disabled">Page {{ page + 1 }} / {{ t.page_count }}</span>
                <button class="btn btn-outline-secondary" [disabled]="page >= t.page_count - 1" (click)="goPage(page + 1)"><i class="bi bi-chevron-right"></i></button>
              </div>
              <button class="btn btn-sm" [class.btn-warning]="drawMode" [class.btn-outline-warning]="!drawMode" (click)="drawMode = !drawMode">
                <i class="bi bi-bounding-box me-1"></i>{{ drawMode ? 'Dessinez la zone sur la page…' : 'Ajouter une zone' }}
              </button>
              <div class="ms-auto small text-muted">
                <span class="legend bg-primary"></span> champ du PDF
                <span class="legend bg-warning ms-2"></span> zone ajoutée
              </div>
            </div>
            <div class="card-body p-2 bg-secondary-subtle">
              <div #canvas class="page-canvas mx-auto" [class.drawing]="drawMode" [style.aspect-ratio]="pageWidth() + '/' + pageHeight()" (mousedown)="onMouseDown($event)">
                @if (pageImage) {<img [src]="pageImage" class="w-100 h-100 d-block" draggable="false" />}
                @for (f of pageFields(); track f.id) {
                  <div
                    class="zone"
                    [class.overlay]="f.source === 'overlay'"
                    [class.selected]="selected?.id === f.id"
                    [class.unmapped]="!f.mapping && !f.default_value"
                    [style.left.%]="(100 * f.x) / pageWidth()"
                    [style.top.%]="(100 * f.y) / pageHeight()"
                    [style.width.%]="(100 * f.width) / pageWidth()"
                    [style.height.%]="(100 * f.height) / pageHeight()"
                    [title]="f.label || f.name"
                    (mousedown)="onZoneMouseDown($event, f)"
                  >
                    <span class="zone-label">{{ f.label || f.name }}</span>
                    @if (f.source === 'overlay') {<span class="handle" (mousedown)="onHandleMouseDown($event, f)"></span>}
                  </div>
                }
                @if (draft) {
                  <div class="zone overlay selected" [style.left.px]="draft.x" [style.top.px]="draft.y" [style.width.px]="draft.w" [style.height.px]="draft.h"></div>
                }
              </div>
            </div>
          </div>
        </div>
        <div class="col-xl-5">
          @if (selected; as f) {
            <div class="card border-warning shadow-sm mb-3">
              <div class="card-header bg-white d-flex justify-content-between align-items-center">
                <span class="fw-semibold">{{ f.source === 'acroform' ? 'Champ du PDF' : 'Zone ajoutée' }} : {{ f.name }}</span>
                <button class="btn-close" (click)="selected = null"></button>
              </div>
              <div class="card-body row g-2">
                <div class="col-12">
                  <label class="form-label small mb-0">Rempli avec</label>
                  <select class="form-select form-select-sm" [(ngModel)]="f.mapping" (ngModelChange)="saveField(f)">
                    <option [ngValue]="null">— Saisie manuelle / valeur par défaut —</option>
                    @for (g of groups; track g.name) {
                      <optgroup [label]="g.name">
                        @for (sf of g.fields; track sf.key) {<option [ngValue]="sf.key">{{ sf.label }}</option>}
                      </optgroup>
                    }
                  </select>
                </div>
                <div class="col-md-6">
                  <label class="form-label small mb-0">Libellé affiché</label>
                  <input class="form-control form-control-sm" [(ngModel)]="f.label" (change)="saveField(f)" />
                </div>
                <div class="col-md-6">
                  <label class="form-label small mb-0">Valeur par défaut</label>
                  <input class="form-control form-control-sm" [(ngModel)]="f.default_value" (change)="saveField(f)" [placeholder]="f.field_type === 'checkbox' ? 'true / false' : ''" />
                </div>
                @if (f.source === 'overlay') {
                  <div class="col-md-6">
                    <label class="form-label small mb-0">Nom technique</label>
                    <input class="form-control form-control-sm" [(ngModel)]="f.name" (change)="saveField(f)" />
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small mb-0">Type</label>
                    <select class="form-select form-select-sm" [(ngModel)]="f.field_type" (ngModelChange)="saveField(f)">
                      @for (ft of overlayTypes; track ft.key) {<option [value]="ft.key">{{ ft.value }}</option>}
                    </select>
                  </div>
                  <div class="col-md-4">
                    <label class="form-label small mb-0">Taille police</label>
                    <input class="form-control form-control-sm" type="number" min="5" max="30" [(ngModel)]="f.font_size" (change)="saveField(f)" />
                  </div>
                  <div class="col-md-8 d-flex align-items-end">
                    <button class="btn btn-sm btn-outline-danger ms-auto" (click)="deleteField(f)"><i class="bi bi-trash me-1"></i>Supprimer la zone</button>
                  </div>
                } @else {
                  <div class="col-12 small text-muted">Type : {{ fieldTypes[f.field_type] }} · position fixée par le PDF</div>
                }
              </div>
            </div>
          }
          <div class="card border-0 shadow-sm">
            <div class="card-header bg-white fw-semibold d-flex justify-content-between">
              <span>Tous les champs ({{ t.fields?.length }})</span>
              <span class="small text-muted">{{ mappedCount() }} lié(s)</span>
            </div>
            <div class="list-group list-group-flush overflow-auto" style="max-height: 60vh">
              @for (f of t.fields; track f.id) {
                <button type="button" class="list-group-item list-group-item-action d-flex align-items-center small" [class.active]="selected?.id === f.id" (click)="select(f)">
                  <span class="legend me-2" [class.bg-primary]="f.source === 'acroform'" [class.bg-warning]="f.source === 'overlay'"></span>
                  <span class="flex-grow-1 text-truncate">{{ f.label || f.name }} <span class="opacity-75">· p.{{ f.page + 1 }}</span></span>
                  @if (f.mapping) {
                    <span class="badge text-bg-success">{{ labelFor(f.mapping) }}</span>
                  } @else if (f.default_value) {
                    <span class="badge text-bg-secondary">« {{ f.default_value }} »</span>
                  } @else {
                    <span class="badge text-bg-light border">manuel</span>
                  }
                </button>
              } @empty {
                <div class="list-group-item text-muted small">Aucun champ. Ajoutez des zones sur la page.</div>
              }
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .page-canvas { position: relative; max-width: 900px; background: white; user-select: none; box-shadow: 0 0 6px rgba(0,0,0,.25); }
      .page-canvas.drawing { cursor: crosshair; }
      .zone { position: absolute; border: 1.5px solid #0d6efd; background: rgba(13,110,253,.12); cursor: pointer; overflow: hidden; }
      .zone.overlay { border-color: #e0a800; background: rgba(255,193,7,.2); cursor: move; }
      .zone.unmapped { border-style: dashed; }
      .zone.selected { outline: 2px solid #dc3545; z-index: 2; }
      .zone-label { font-size: 9px; line-height: 1; padding: 1px 2px; color: #333; white-space: nowrap; pointer-events: none; }
      .handle { position: absolute; right: 0; bottom: 0; width: 8px; height: 8px; background: #dc3545; cursor: nwse-resize; }
      .legend { display: inline-block; width: 10px; height: 10px; border-radius: 2px; }
    `,
  ],
})
export class TemplateEditorComponent implements OnInit, OnDestroy {
  @Input() id!: string;
  @ViewChild('canvas') canvasRef?: ElementRef<HTMLDivElement>;
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  auth = inject(AuthService);

  template: DocTemplate | null = null;
  studentFields: StudentField[] = [];
  groups: { name: string; fields: StudentField[] }[] = [];
  page = 0;
  pageImage: string | null = null;
  selected: TemplateField | null = null;
  drawMode = false;
  draft: { x: number; y: number; w: number; h: number } | null = null;
  kinds = KIND_LABELS;
  fieldTypes = FIELD_TYPES;
  overlayTypes = entries(FIELD_TYPES).filter((e) => ['text', 'multiline', 'checkbox'].includes(e.key));
  private drag: DragState | null = null;
  private moveListener = (e: MouseEvent) => this.onMouseMove(e);
  private upListener = (e: MouseEvent) => this.onMouseUp(e);

  ngOnInit(): void {
    this.api.studentFields().subscribe((list) => {
      this.studentFields = list;
      const map = new Map<string, StudentField[]>();
      list.forEach((f) => map.set(f.group, [...(map.get(f.group) || []), f]));
      this.groups = [...map.entries()].map(([name, fields]) => ({ name, fields }));
    });
    this.load();
    window.addEventListener('mousemove', this.moveListener);
    window.addEventListener('mouseup', this.upListener);
  }

  ngOnDestroy(): void {
    window.removeEventListener('mousemove', this.moveListener);
    window.removeEventListener('mouseup', this.upListener);
    if (this.pageImage) URL.revokeObjectURL(this.pageImage);
  }

  load(): void {
    this.api.template(+this.id).subscribe((t) => {
      this.template = t;
      this.loadPage();
    });
  }

  loadPage(): void {
    this.api.blob(`/api/templates/${this.id}/pages/${this.page}.png?scale=2`).subscribe((b) => {
      if (this.pageImage) URL.revokeObjectURL(this.pageImage);
      this.pageImage = URL.createObjectURL(b);
    });
  }

  goPage(p: number): void {
    this.page = p;
    this.selected = null;
    this.loadPage();
  }

  pageWidth(): number {
    return this.template?.page_sizes[this.page]?.width || 595;
  }

  pageHeight(): number {
    return this.template?.page_sizes[this.page]?.height || 842;
  }

  pageFields(): TemplateField[] {
    return (this.template?.fields || []).filter((f) => f.page === this.page);
  }

  mappedCount(): number {
    return (this.template?.fields || []).filter((f) => f.mapping).length;
  }

  labelFor(key: string): string {
    return this.studentFields.find((f) => f.key === key)?.label || key;
  }

  select(f: TemplateField): void {
    if (f.page !== this.page) {
      this.page = f.page;
      this.loadPage();
    }
    this.selected = f;
  }

  private scale(): number {
    const el = this.canvasRef?.nativeElement;
    return el ? el.clientWidth / this.pageWidth() : 1;
  }

  private localPoint(e: MouseEvent): { x: number; y: number } {
    const rect = this.canvasRef!.nativeElement.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  onMouseDown(e: MouseEvent): void {
    if (!this.drawMode) return;
    e.preventDefault();
    const p = this.localPoint(e);
    this.drag = { mode: 'draw', startX: p.x, startY: p.y };
    this.draft = { x: p.x, y: p.y, w: 0, h: 0 };
  }

  onZoneMouseDown(e: MouseEvent, f: TemplateField): void {
    e.stopPropagation();
    this.selected = f;
    if (f.source !== 'overlay' || this.drawMode) return;
    e.preventDefault();
    const p = this.localPoint(e);
    this.drag = { mode: 'move', startX: p.x, startY: p.y, field: f, orig: { x: f.x, y: f.y, width: f.width, height: f.height } };
  }

  onHandleMouseDown(e: MouseEvent, f: TemplateField): void {
    e.stopPropagation();
    e.preventDefault();
    this.selected = f;
    const p = this.localPoint(e);
    this.drag = { mode: 'resize', startX: p.x, startY: p.y, field: f, orig: { x: f.x, y: f.y, width: f.width, height: f.height } };
  }

  onMouseMove(e: MouseEvent): void {
    if (!this.drag || !this.canvasRef) return;
    const p = this.localPoint(e);
    const s = this.scale();
    if (this.drag.mode === 'draw' && this.draft) {
      this.draft = {
        x: Math.min(p.x, this.drag.startX),
        y: Math.min(p.y, this.drag.startY),
        w: Math.abs(p.x - this.drag.startX),
        h: Math.abs(p.y - this.drag.startY),
      };
      return;
    }
    const f = this.drag.field!;
    const o = this.drag.orig!;
    const dx = (p.x - this.drag.startX) / s;
    const dy = (p.y - this.drag.startY) / s;
    if (this.drag.mode === 'move') {
      f.x = Math.max(0, Math.min(this.pageWidth() - f.width, o.x + dx));
      f.y = Math.max(0, Math.min(this.pageHeight() - f.height, o.y + dy));
    } else {
      f.width = Math.max(10, o.width + dx);
      f.height = Math.max(6, o.height + dy);
    }
  }

  onMouseUp(_: MouseEvent): void {
    const drag = this.drag;
    this.drag = null;
    if (!drag) return;
    if (drag.mode === 'draw' && this.draft) {
      const s = this.scale();
      const d = this.draft;
      this.draft = null;
      if (d.w < 4 || d.h < 4) return;
      this.createZone({ x: d.x / s, y: d.y / s, width: d.w / s, height: d.h / s });
      return;
    }
    const f = drag.field!;
    const o = drag.orig!;
    if (f.x !== o.x || f.y !== o.y || f.width !== o.width || f.height !== o.height) this.saveField(f);
  }

  createZone(rect: { x: number; y: number; width: number; height: number }): void {
    const n = (this.template?.fields?.length || 0) + 1;
    const body: Partial<TemplateField> = {
      name: `zone_${n}`,
      label: `Zone ${n}`,
      page: this.page,
      field_type: 'text',
      font_size: Math.max(6, Math.min(14, Math.round(rect.height * 0.7))),
      ...rect,
    };
    this.api.addField(+this.id, body).subscribe({
      next: (f) => {
        this.template!.fields = [...(this.template!.fields || []), f];
        this.selected = f;
        this.drawMode = false;
        this.refreshKind();
      },
      error: (e) => this.toast.error(e),
    });
  }

  saveField(f: TemplateField): void {
    const body: Partial<TemplateField> = { label: f.label, mapping: f.mapping, default_value: f.default_value || null };
    if (f.source === 'overlay') Object.assign(body, { name: f.name, field_type: f.field_type, font_size: f.font_size, x: f.x, y: f.y, width: f.width, height: f.height });
    this.api.updateField(+this.id, f.id, body).subscribe({ error: (e) => this.toast.error(e) });
  }

  deleteField(f: TemplateField): void {
    this.api.deleteField(+this.id, f.id).subscribe({
      next: () => {
        this.template!.fields = this.template!.fields!.filter((x) => x.id !== f.id);
        this.selected = null;
        this.refreshKind();
      },
      error: (e) => this.toast.error(e),
    });
  }

  private refreshKind(): void {
    this.api.template(+this.id).subscribe((t) => (this.template!.kind = t.kind));
  }

  rename(): void {
    if (!this.template) return;
    this.api.updateTemplate(this.template.id, { name: this.template.name }).subscribe({ next: () => this.toast.show('Nom mis à jour'), error: (e) => this.toast.error(e) });
  }

  downloadOriginal(): void {
    this.api.download(`/api/templates/${this.id}/file`, 'modele.pdf').subscribe({ error: (e) => this.toast.error(e) });
  }

  remove(): void {
    if (!confirm('Supprimer ce modèle ? Il sera retiré de toutes les rentrées et de tous les étudiants.')) return;
    this.api.deleteTemplate(+this.id).subscribe({ next: () => this.router.navigate(['/modeles']), error: (e) => this.toast.error(e) });
  }
}
