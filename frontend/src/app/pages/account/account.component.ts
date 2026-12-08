import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-account',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h1 class="h3 mb-3">Mon compte</h1>
    <div class="card border-0 shadow-sm" style="max-width: 480px">
      <div class="card-body">
        <p class="mb-1"><strong>{{ auth.user()?.full_name }}</strong></p>
        <p class="text-muted small">{{ auth.user()?.email }} · {{ auth.user()?.role }}</p>
        <hr />
        <h6>Changer le mot de passe</h6>
        <form (ngSubmit)="change()" #f="ngForm">
          <input class="form-control mb-2" type="password" placeholder="Mot de passe actuel" name="current" [(ngModel)]="current" required />
          <input class="form-control mb-2" type="password" placeholder="Nouveau mot de passe (6 caractères min.)" name="next" [(ngModel)]="next" required minlength="6" />
          <button class="btn btn-primary" [disabled]="f.invalid">Enregistrer</button>
        </form>
      </div>
    </div>
  `,
})
export class AccountComponent {
  auth = inject(AuthService);
  private api = inject(ApiService);
  private toast = inject(ToastService);
  current = '';
  next = '';

  change(): void {
    this.api.changePassword(this.current, this.next).subscribe({
      next: () => {
        this.toast.show('Mot de passe modifié');
        this.current = this.next = '';
      },
      error: (e) => this.toast.error(e),
    });
  }
}
