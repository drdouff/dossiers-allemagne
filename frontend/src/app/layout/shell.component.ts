import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="d-flex min-vh-100">
      <nav class="sidebar d-flex flex-column flex-shrink-0 p-3 text-white" [class.open]="menuOpen">
        <a routerLink="/" class="d-flex align-items-center mb-3 text-white text-decoration-none">
          <i class="bi bi-airplane-fill fs-4 me-2"></i>
          <span class="fs-5 fw-semibold">Dossiers Allemagne</span>
        </a>
        <hr />
        <ul class="nav nav-pills flex-column mb-auto" (click)="menuOpen = false">
          @for (item of menu; track item.link) {
            <li class="nav-item">
              <a class="nav-link text-white" [routerLink]="item.link" routerLinkActive="active">
                <i class="bi {{ item.icon }} me-2"></i>{{ item.label }}
              </a>
            </li>
          }
          @if (auth.isAdmin()) {
            <li class="nav-item">
              <a class="nav-link text-white" routerLink="/utilisateurs" routerLinkActive="active">
                <i class="bi bi-people me-2"></i>Utilisateurs
              </a>
            </li>
          }
        </ul>
        <hr />
        <div class="small">
          <a routerLink="/mon-compte" class="text-white text-decoration-none d-block mb-1">
            <i class="bi bi-person-circle me-1"></i>{{ auth.user()?.full_name }}
            <span class="badge bg-light text-dark ms-1">{{ auth.user()?.role }}</span>
          </a>
          <button class="btn btn-sm btn-outline-light w-100 mt-2" (click)="auth.logout()">
            <i class="bi bi-box-arrow-right me-1"></i>Déconnexion
          </button>
        </div>
      </nav>
      <div class="flex-grow-1 bg-light overflow-auto">
        <div class="d-md-none p-2 bg-white border-bottom">
          <button class="btn btn-outline-secondary btn-sm" (click)="menuOpen = !menuOpen"><i class="bi bi-list"></i> Menu</button>
        </div>
        <main class="container-fluid py-4 px-md-4">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .sidebar { width: 250px; background: #1f4e79; }
      .sidebar .nav-link.active { background: rgba(255, 255, 255, 0.18); }
      .sidebar .nav-link:hover { background: rgba(255, 255, 255, 0.1); }
      @media (max-width: 767.98px) {
        .sidebar { position: fixed; z-index: 1040; height: 100vh; transform: translateX(-100%); transition: transform 0.2s; }
        .sidebar.open { transform: none; }
      }
    `,
  ],
})
export class ShellComponent {
  auth = inject(AuthService);
  menuOpen = false;
  menu = [
    { link: '/tableau-de-bord', label: 'Tableau de bord', icon: 'bi-speedometer2' },
    { link: '/rentrees', label: 'Rentrées', icon: 'bi-calendar-event' },
    { link: '/ecoles', label: 'Écoles & employeurs', icon: 'bi-building' },
    { link: '/etudiants', label: 'Étudiants', icon: 'bi-mortarboard' },
    { link: '/modeles', label: 'Modèles PDF', icon: 'bi-file-earmark-pdf' },
    { link: '/echeances', label: 'Échéances', icon: 'bi-alarm' },
    { link: '/historique', label: 'Historique', icon: 'bi-clock-history' },
  ];
}
