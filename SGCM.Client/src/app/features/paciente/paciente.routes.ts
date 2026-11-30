import { Routes } from '@angular/router';

/** Pantallas del paciente. Se cargan solo cuando la sesión es de un paciente. */
export const PACIENTE_ROUTES: Routes = [
  { path: 'inicio', title: 'Inicio', loadComponent: () => import('./home/home').then((m) => m.PatientHomePage) },
  { path: 'agendar', title: 'Agendar cita', loadComponent: () => import('./schedule/schedule').then((m) => m.SchedulePage) },
  { path: 'citas', title: 'Mis citas', loadComponent: () => import('./appointments/appointments').then((m) => m.PatientAppointmentsPage) },
  { path: 'historial', title: 'Historial médico', loadComponent: () => import('./history/history').then((m) => m.PatientHistoryPage) },
  { path: 'perfil', title: 'Mi perfil', loadComponent: () => import('./profile/profile').then((m) => m.PatientProfilePage) },
];
