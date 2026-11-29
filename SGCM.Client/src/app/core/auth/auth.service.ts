import { HttpClient, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, finalize, firstValueFrom, map, Observable, of, shareReplay, tap } from 'rxjs';
import { AUTH_API, SESSION_MODE_COOKIE, SESSION_MODE_HEADER } from '../http/api-paths';
import { readSessionClaims } from './jwt';
import { LoginOutcome, LoginResponse, RefreshResponse, SessionClaims } from './session.models';

const COOKIE_MODE_HEADERS = new HttpHeaders({ [SESSION_MODE_HEADER]: SESSION_MODE_COOKIE });

/**
 * Estado de la sesión del navegador. El access token vive solo en memoria: así un XSS no lo
 * encuentra en el almacenamiento del navegador, y el refresh token queda en una cookie HttpOnly
 * que este código nunca ve.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly accessToken = signal<string | null>(null);
  /** Una sola renovación en curso, compartida por todas las peticiones que fallen a la vez. */
  private refreshInFlight: Observable<string> | null = null;

  /** Token actual para el encabezado Authorization; `null` sin sesión. */
  readonly token = this.accessToken.asReadonly();
  readonly session = computed<SessionClaims | null>(() => {
    const token = this.accessToken();
    return token === null ? null : readSessionClaims(token);
  });
  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly role = computed(() => this.session()?.role ?? null);
  readonly pendingStep = computed(() => this.session()?.pendingStep ?? null);
  readonly expiresAt = computed(() => this.session()?.expiresAt ?? null);

  /** URL protegida que el usuario pidió sin sesión, para volver a ella tras iniciar sesión. */
  redirectUrl: string | null = null;

  /** Devuelve la URL guardada y la borra, para que se use una sola vez. */
  takeRedirectUrl(): string | null {
    const url = this.redirectUrl;
    this.redirectUrl = null;
    return url;
  }

  /**
   * Intenta restaurar la sesión con la cookie de refresh al arrancar la app.
   * Cualquier fallo (401, 400 o sin red) deja la app sin sesión en lugar de bloquear el arranque.
   */
  restoreSession(): Promise<void> {
    return firstValueFrom(
      this.refresh().pipe(
        map(() => undefined),
        catchError(() => of(undefined)),
      ),
    );
  }

  /**
   * Inicia sesión en modo cookie.
   *
   * @returns Si requiere segundo factor (no disponible en la web) y el paso pendiente, si lo hay.
   * @throws HttpErrorResponse con las credenciales inválidas, el límite de intentos o fallos de red.
   */
  login(email: string, password: string): Observable<LoginOutcome> {
    return this.http
      .post<LoginResponse>(AUTH_API.login, { email, password }, { headers: COOKIE_MODE_HEADERS })
      .pipe(
        tap((response) => {
          if (!response.requiresTwoFactor && response.accessToken) {
            this.startSession(response.accessToken);
          }
        }),
        map((response) => ({
          requiresTwoFactor: response.requiresTwoFactor,
          pendingStep: response.pendingStep,
        })),
      );
  }

  /**
   * Renueva el access token con la cookie de refresh. Las llamadas simultáneas comparten la misma
   * petición: el backend rota el refresh token en cada uso, así que una segunda renovación
   * paralela presentaría un token ya consumido y se tomaría como robo.
   */
  refresh(): Observable<string> {
    this.refreshInFlight ??= this.http
      .post<RefreshResponse>(AUTH_API.refresh, {}, { headers: COOKIE_MODE_HEADERS })
      .pipe(
        map((response) => {
          this.startSession(response.accessToken);
          return response.accessToken;
        }),
        finalize(() => (this.refreshInFlight = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshInFlight;
  }

  /**
   * Adopta el access token de una sesión nueva sin pedir otra renovación. Lo usan el login, el
   * refresh y los endpoints que cierran un paso pendiente (cambio de contraseña temporal, perfil):
   * todos devuelven una sesión nueva con su propio `pending_step`, que pasa a ser el vigente.
   */
  startSession(accessToken: string): void {
    this.accessToken.set(accessToken);
  }

  /** Cierra la sesión en el servidor (revoca la cookie) y limpia el estado local aunque falle. */
  logout(): Observable<void> {
    // Cerrar sesión a propósito descarta también la URL pendiente, para que no la herede otro usuario.
    this.redirectUrl = null;
    return this.http.post<void>(AUTH_API.logout, {}, { headers: COOKIE_MODE_HEADERS }).pipe(
      catchError(() => of(undefined)),
      finalize(() => this.clearSession()),
      map(() => undefined),
    );
  }

  /** Descarta la sesión solo en el navegador (token vencido o rechazado). */
  clearSession(): void {
    this.accessToken.set(null);
  }
}
