import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { User } from '../../core/models';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <h1 class="h3 mb-3">Utilisateurs</h1>
    <div class="card border-0 shadow-sm mb-4">
      <div class="card-header bg-white fw-semibold">Nouvel utilisateur</div>
      <form class="card-body row g-2 align-items-end" (ngSubmit)="create()" #f="ngForm">
        <div class="col-md-3"><label class="form-label small">Nom complet</label><input class="form-control" name="full_name" [(ngModel)]="model.full_name" required /></div>
        <div class="col-md-3"><label class="form-label small">Email</label><input class="form-control" type="email" name="email" [(ngModel)]="model.email" required /></div>
        <div class="col-md-2"><label class="form-label small">Mot de passe</label><input class="form-control" type="password" name="password" [(ngModel)]="model.password" required minlength="6" /></div>
        <div class="col-md-2">
          <label class="form-label small">Rôle</label>
          <select class="form-select" name="role" [(ngModel)]="model.role"><option value="agent">Agent</option><option value="admin">Administrateur</option></select>
        </div>
        <div class="col-md-2"><button class="btn btn-primary w-100" [disabled]="f.invalid">Créer</button></div>
      </form>
    </div>
    <div class="card border-0 shadow-sm">
      <table class="table align-middle mb-0">
        <thead class="table-light"><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Actif</th><th>Créé le</th><th></th></tr></thead>
        <tbody>
          @for (u of users; track u.id) {
            <tr>
              <td>{{ u.full_name }}</td>
              <td>{{ u.email }}</td>
              <td>
                <select class="form-select form-select-sm w-auto" [ngModel]="u.role" (ngModelChange)="update(u, { role: $event })" [disabled]="u.id === me()?.id">
                  <option value="agent">Agent</option><option value="admin">Administrateur</option>
                </select>
              </td>
              <td><div class="form-check form-switch"><input class="form-check-input" type="checkbox" [checked]="u.is_active" [disabled]="u.id === me()?.id" (change)="update(u, { is_active: !u.is_active })" /></div></td>
              <td class="small text-muted">{{ u.created_at + 'Z' | date: 'dd/MM/yyyy' }}</td>
              <td class="text-end"><button class="btn btn-sm btn-outline-secondary" (click)="resetPassword(u)"><i class="bi bi-key"></i> Mot de passe</button></td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class UserListComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  me = inject(AuthService).user;
  users: User[] = [];
  model = { full_name: '', email: '', password: '', role: 'agent' };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.users().subscribe((u) => (this.users = u));
  }

  create(): void {
    this.api.createUser(this.model).subscribe({
      next: () => {
        this.toast.show('Utilisateur créé');
        this.model = { full_name: '', email: '', password: '', role: 'agent' };
        this.load();
      },
      error: (e) => this.toast.error(e),
    });
  }

  update(u: User, body: Partial<User>): void {
    this.api.updateUser(u.id, body).subscribe({ next: () => (this.toast.show('Utilisateur mis à jour'), this.load()), error: (e) => (this.toast.error(e), this.load()) });
  }

  resetPassword(u: User): void {
    const password = prompt(`Nouveau mot de passe pour ${u.full_name} (6 caractères min.)`);
    if (!password) return;
    this.api.updateUser(u.id, { password }).subscribe({ next: () => this.toast.show('Mot de passe modifié'), error: (e) => this.toast.error(e) });
  }
}
