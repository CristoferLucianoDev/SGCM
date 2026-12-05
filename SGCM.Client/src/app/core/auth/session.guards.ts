import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { UserRole } from './session.models';

/** Primer segmento de las URLs que exigen sesión. Sirve para distinguirlas de una URL inexistente. */
export const PROTECTED_PATHS: ReadonlySet<string> = new Set([
  'inicio', 'citas', 'historial', 'perfil', 'cambiar-clave', 'agendar',
  'disponibilidad', 'reportes', 'recordatorios', 'medicos', 'seguros',
]);

/**
 * Decide si una URL del área con sesión puede resolverse.
 * Se evalúa como `canMatch` y no como `canActivate` porque los hijos también usan `canMatch` por
 * rol: sin sesión, esos hijos no coinciden y el usuario vería un 404 en lugar del login.
 */
export const sessionMatch: CanMatchFn = (_route, segments) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const first = segments[0]?.path ?? '';

  if (!auth.isAuthenticated()) {
    if (!PROTECTED_PATHS.has(first)) {
      return false;
    }
    // La URL completa de la navegación en curso conserva los query params (por ejemplo ?medico=3).
    const requested = router.currentNavigation()?.extractedUrl;
    auth.redirectUrl = requested ? router.serializeUrl(requested) : '/' + segments.map((segment) => segment.path).join('/');
    return router.createUrlTree(['/login']);
  }

  return auth.pendingStep() ? router.createUrlTree(['/primer-acceso']) : true;
};

/** Páginas de acceso: con sesión no tienen sentido y llevan al inicio del rol. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).createUrlTree(['/inicio']) : true;
};

/** El primer acceso existe solo para quien tiene sesión y un paso pendiente. */
export const pendingStepGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }
  return auth.pendingStep() ? true : router.createUrlTree(['/inicio']);
};

/** Resuelve una misma URL a distintas pantallas según el rol de la sesión. */
export function hasRole(...roles: readonly UserRole[]): CanMatchFn {
  return () => {
    const role = inject(AuthService).role();
    return role !== null && roles.includes(role);
  };
}
