import { Routes } from '@angular/router';

/** Pantallas del administrador. Se cargan solo cuando la sesión es de un administrador. */
export const ADMIN_ROUTES: Routes = [
  { path: 'inicio', title: 'Especialidades', loadComponent: () => import('./specialties/specialties').then((m) => m.SpecialtiesPage) },
  { path: 'seguros', title: 'Seguros', loadComponent: () => import('./insurers/insurers').then((m) => m.InsurersPage) },
];
