import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="min-vh-100 d-flex align-items-center justify-content-center bg-light">
      <div class="card shadow-sm" style="width: 380px">
        <div class="card-body p-4">
          <div class="text-center mb-4">
            <i class="bi bi-airplane-fill fs-1 text-primary"></i>
            <h1 class="h4 mt-2">Dossiers Allemagne</h1>
            <p class="text-muted small mb-0">Formation en soins infirmiers</p>
          </div>
          <form (ngSubmit)="submit()">
            <div class="mb-3">
              <label class="form-label">Email</label>
              <input class="form-control" type="email" name="email" [(ngModel)]="email" required autofocus />
            </div>
            <div class="mb-3">
              <label class="form-label">Mot de passe</label>
              <input class="form-control" type="password" name="password" [(ngModel)]="password" required />
            </div>
            @if (error) {
              <div class="alert alert-danger py-2 small">{{ error }}</div>
            }
            <button class="btn btn-primary w-100" [disabled]="loading">
              @if (loading) {<span class="spinner-border spinner-border-sm me-1"></span>}
              Se connecter
            </button>
          </form>
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  email = '';
  password = '';
  error = '';
  loading = false;

  submit(): void {
    this.loading = true;
    this.error = '';
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/']),
      error: (e) => {
        this.loading = false;
        this.error = e.error?.detail || 'Connexion impossible';
      },
    });
  }
}
