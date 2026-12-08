import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth.guard';
import { ShellComponent } from './layout/shell.component';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent) },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'tableau-de-bord' },
      { path: 'tableau-de-bord', loadComponent: () => import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent) },
      { path: 'rentrees', loadComponent: () => import('./pages/intakes/intake-list.component').then((m) => m.IntakeListComponent) },
      { path: 'rentrees/:id', loadComponent: () => import('./pages/intakes/intake-detail.component').then((m) => m.IntakeDetailComponent) },
      { path: 'ecoles', loadComponent: () => import('./pages/schools/school-list.component').then((m) => m.SchoolListComponent) },
      { path: 'ecoles/:id', loadComponent: () => import('./pages/schools/school-detail.component').then((m) => m.SchoolDetailComponent) },
      { path: 'etudiants', loadComponent: () => import('./pages/students/student-list.component').then((m) => m.StudentListComponent) },
      { path: 'etudiants/nouveau', loadComponent: () => import('./pages/students/student-form.component').then((m) => m.StudentFormComponent) },
      { path: 'etudiants/:id/modifier', loadComponent: () => import('./pages/students/student-form.component').then((m) => m.StudentFormComponent) },
      { path: 'etudiants/:id', loadComponent: () => import('./pages/students/student-detail.component').then((m) => m.StudentDetailComponent) },
      { path: 'documents/:id', loadComponent: () => import('./pages/documents/document-fill.component').then((m) => m.DocumentFillComponent) },
      { path: 'modeles', loadComponent: () => import('./pages/templates/template-list.component').then((m) => m.TemplateListComponent) },
      { path: 'modeles/:id', loadComponent: () => import('./pages/templates/template-editor.component').then((m) => m.TemplateEditorComponent) },
      { path: 'echeances', loadComponent: () => import('./pages/deadlines/deadline-list.component').then((m) => m.DeadlineListComponent) },
      { path: 'historique', loadComponent: () => import('./pages/audit/audit-list.component').then((m) => m.AuditListComponent) },
      { path: 'utilisateurs', canActivate: [adminGuard], loadComponent: () => import('./pages/users/user-list.component').then((m) => m.UserListComponent) },
      { path: 'mon-compte', loadComponent: () => import('./pages/account/account.component').then((m) => m.AccountComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
