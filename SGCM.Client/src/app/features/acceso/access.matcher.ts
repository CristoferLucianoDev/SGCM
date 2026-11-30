import { ActivatedRouteSnapshot, UrlMatchResult, UrlSegment } from '@angular/router';

const ACCESS_MODES: readonly string[] = ['login', 'registro'];

/**
 * Hace que /login y /registro compartan una misma configuración de ruta. Así Angular reutiliza el
 * componente al cambiar de una a otra y la tarjeta deslizante se anima en lugar de recrearse.
 */
export function accessMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length === 1 && ACCESS_MODES.includes(segments[0].path)) {
    return { consumed: segments, posParams: { mode: segments[0] } };
  }
  return null;
}

/** Título de pestaña según el modo de la ruta. */
export function accessTitle(route: ActivatedRouteSnapshot): string {
  return route.paramMap.get('mode') === 'registro' ? 'Crear cuenta' : 'Iniciar sesión';
}
