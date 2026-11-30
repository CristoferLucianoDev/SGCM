import { Routes } from '@angular/router';
import { guestGuard, hasRole, pendingStepGuard, sessionMatch } from './core/auth/session.guards';
import { accessMatcher, accessTitle } from './features/acceso/access.matcher';

export const routes: Routes = [
  // Públicas
  { path: '', pathMatch: 'full', title: 'Inicio', loadComponent: () => import('./features/publico/home/home').then((m) => m.HomePage) },
  { path: 'terminos', title: 'Términos y condiciones', loadComponent: () => import('./features/publico/terms/terms').then((m) => m.TermsPage) },
  { path: 'privacidad', title: 'Política de privacidad', loadComponent: () => import('./features/publico/privacy/privacy').then((m) => m.PrivacyPage) },
  { path: 'reportar-problema', title: 'Reportar un problema', loadComponent: () => import('./features/publico/report-problem/report-problem').then((m) => m.ReportProblemPage) },

  // Acceso: solo sin sesión. /login y /registro comparten la misma tarjeta deslizante.
  { matcher: accessMatcher, title: accessTitle, canActivate: [guestGuard], loadComponent: () => import('./features/acceso/login-register/login-register').then((m) => m.LoginRegisterPage) },
  { path: 'recuperar-clave', title: 'Recuperar contraseña', canActivate: [guestGuard], loadComponent: () => import('./features/acceso/forgot-password/forgot-password').then((m) => m.ForgotPasswordPage) },

  // Enlaces de los correos: el backend los arma con estas rutas exactas y se abren con o sin sesión.
  { path: 'cuenta/confirmar', title: 'Confirmar cuenta', loadComponent: () => import('./features/acceso/confirm-email/confirm-email').then((m) => m.ConfirmEmailPage) },
  { path: 'cuenta/restablecer', title: 'Restablecer contraseña', loadComponent: () => import('./features/acceso/reset-password/reset-password').then((m) => m.ResetPasswordPage) },

  { path: 'primer-acceso', title: 'Primer acceso', canActivate: [pendingStepGuard], loadComponent: () => import('./features/acceso/first-access/first-access').then((m) => m.FirstAccessPage) },

  // Con sesión: la misma URL se resuelve a la pantalla del rol de la sesión.
  {
    path: '',
    canMatch: [sessionMatch],
    loadComponent: () => import('./shared/app-shell/app-shell').then((m) => m.AppShell),
    children: [
      { path: '', canMatch: [hasRole('Patient')], loadChildren: () => import('./features/paciente/paciente.routes').then((m) => m.PACIENTE_ROUTES) },
      { path: '', canMatch: [hasRole('Doctor')], loadChildren: () => import('./features/medico/medico.routes').then((m) => m.MEDICO_ROUTES) },
      { path: '', canMatch: [hasRole('Administrator')], loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES) },
      { path: 'cambiar-clave', title: 'Cambiar contraseña', canMatch: [hasRole('Patient', 'Doctor')], loadComponent: () => import('./features/acceso/change-password/change-password').then((m) => m.ChangePasswordPage) },
    ],
  },

  { path: '**', title: 'Página no encontrada', loadComponent: () => import('./features/publico/not-found/not-found').then((m) => m.NotFoundPage) },
];
