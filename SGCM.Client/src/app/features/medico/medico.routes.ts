import { Routes } from '@angular/router';

/** Pantallas del médico. Se cargan solo cuando la sesión es de un médico. */
export const MEDICO_ROUTES: Routes = [
  { path: 'inicio', title: 'Agenda', loadComponent: () => import('./home/home').then((m) => m.DoctorHomePage) },
  { path: 'citas', title: 'Citas', loadComponent: () => import('./appointments/appointments').then((m) => m.DoctorAppointmentsPage) },
  { path: 'historial', title: 'Historial del paciente', loadComponent: () => import('./patient-history/patient-history').then((m) => m.DoctorPatientHistoryPage) },
  { path: 'disponibilidad', title: 'Disponibilidad', loadComponent: () => import('./availability/availability').then((m) => m.AvailabilityPage) },
  { path: 'reportes', title: 'Reportes', loadComponent: () => import('./reports/reports').then((m) => m.ReportsPage) },
  { path: 'recordatorios', title: 'Recordatorios', loadComponent: () => import('./reminders/reminders').then((m) => m.RemindersPage) },
  { path: 'perfil', title: 'Mi perfil', loadComponent: () => import('./profile/profile').then((m) => m.DoctorProfilePage) },
];
