import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import {
  API_PREFIX, AUTH_API, PROFILE_COMPLETION_API, SESSION_MODE_COOKIE, SESSION_MODE_HEADER,
} from './api-paths';

const UNAUTHORIZED = 401;
const REFRESH_REJECTED: readonly number[] = [400, 401];
const COOKIE_MODE_URLS: readonly string[] = [
  AUTH_API.login, AUTH_API.refresh, AUTH_API.logout, AUTH_API.changeTemporaryPassword,
  ...PROFILE_COMPLETION_API,
];
/** Un 401 de estos endpoints es la respuesta esperada, no una sesión vencida: renovar sería un bucle. */
const NO_RENEWAL_URLS: readonly string[] = [AUTH_API.login, AUTH_API.refresh, AUTH_API.logout];

const pathOf = (request: HttpRequest<unknown>): string => request.url.split('?')[0];

function decorate(request: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  const headers: Record<string, string> = {};
  if (token !== null) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (COOKIE_MODE_URLS.includes(pathOf(request))) {
    headers[SESSION_MODE_HEADER] = SESSION_MODE_COOKIE;
  }
  return Object.keys(headers).length === 0 ? request : request.clone({ setHeaders: headers });
}

/**
 * Agrega las credenciales a las peticiones de la API y, ante un 401 en una petición protegida,
 * renueva la sesión una sola vez (compartida con las demás peticiones fallidas) y reintenta.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(API_PREFIX)) {
    return next(request);
  }

  const auth = inject(AuthService);
  const router = inject(Router);
  const sentToken = auth.token();

  const endSession = (): void => {
    // Si la sesión muere en pleno primer acceso, volver ahí no tiene sentido: se conserva lo que ya estaba guardado.
    if (!router.url.startsWith('/primer-acceso')) {
      auth.redirectUrl = router.url;
    }
    auth.clearSession();
    void router.navigateByUrl('/login');
  };

  return next(decorate(request, sentToken)).pipe(
    catchError((error: unknown) => {
      const renewable =
        error instanceof HttpErrorResponse &&
        error.status === UNAUTHORIZED &&
        sentToken !== null &&
        !NO_RENEWAL_URLS.includes(pathOf(request));
      if (!renewable) {
        return throwError(() => error);
      }

      // Otra petición ya renovó la sesión mientras esta viajaba: se reintenta con el token vigente
      // en lugar de rotar otra vez la cookie de refresh.
      const current = auth.token();
      const renewed$ = current !== null && current !== sentToken ? of(current) : auth.refresh();

      return renewed$.pipe(
        catchError((refreshError: unknown) => {
          // Solo un rechazo explícito del refresh prueba que la sesión murió; con un fallo de red o
          // un 5xx la cookie puede seguir siendo válida y no se debe sacar al usuario.
          if (refreshError instanceof HttpErrorResponse && REFRESH_REJECTED.includes(refreshError.status)) {
            endSession();
          }
          return throwError(() => refreshError);
        }),
        switchMap((token) =>
          next(decorate(request, token)).pipe(
            catchError((retryError: unknown) => {
              if (retryError instanceof HttpErrorResponse && retryError.status === UNAUTHORIZED) {
                endSession();
              }
              return throwError(() => retryError);
            }),
          ),
        ),
      );
    }),
  );
};
