import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, PartialMatchRouteSnapshot, provideRouter, Route, Router, RouterStateSnapshot, UrlSegment, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';
import { guestGuard, pendingStepGuard, sessionMatch } from './session.guards';
import { fakeJwt } from './testing/fake-jwt';

describe('guards de sesión y paso pendiente', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  const run = <T>(fn: () => T): T => runInInjectionContext(TestBed.inject(EnvironmentInjector), fn);
  const urlOf = (result: unknown): string => router.serializeUrl(result as UrlTree);
  const activate = () => run(() => pendingStepGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
  const match = (...paths: string[]) =>
    run(() => sessionMatch({} as Route, paths.map((path) => new UrlSegment(path, {})), {} as PartialMatchRouteSnapshot));

  describe('pendingStepGuard (/primer-acceso)', () => {
    it('sin sesión lleva al login', () => {
      expect(urlOf(activate())).toBe('/login');
    });

    it('con un paso pendiente deja entrar', () => {
      auth.startSession(fakeJwt('Doctor', 'change_password'));

      expect(activate()).toBe(true);
    });

    it('sin paso pendiente lleva a /inicio', () => {
      auth.startSession(fakeJwt('Patient'));

      expect(urlOf(activate())).toBe('/inicio');
    });

    it('deja de dejar entrar cuando la sesión nueva cierra el último paso', () => {
      auth.startSession(fakeJwt('Doctor', 'doctor_profile'));
      expect(activate()).toBe(true);

      auth.startSession(fakeJwt('Doctor'));

      expect(urlOf(activate())).toBe('/inicio');
    });
  });

  describe('sessionMatch (área con sesión)', () => {
    it('con un paso pendiente manda al primer acceso en lugar de la pantalla pedida', () => {
      auth.startSession(fakeJwt('Patient', 'patient_profile'));

      expect(urlOf(match('inicio'))).toBe('/primer-acceso');
      expect(urlOf(match('citas'))).toBe('/primer-acceso');
    });

    it('sin paso pendiente deja pasar', () => {
      auth.startSession(fakeJwt('Patient'));

      expect(match('inicio')).toBe(true);
    });

    it('sin sesión guarda la URL pedida y lleva al login', () => {
      expect(urlOf(match('agendar'))).toBe('/login');
      expect(auth.redirectUrl).toBe('/agendar');
    });

    it('sin sesión no intercepta una URL que no es del área protegida', () => {
      expect(match('no-existe')).toBe(false);
      expect(auth.redirectUrl).toBeNull();
    });
  });

  describe('guestGuard', () => {
    it('con sesión lleva a /inicio y sin sesión deja ver el acceso', () => {
      const guard = () => run(() => guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
      expect(guard()).toBe(true);

      auth.startSession(fakeJwt('Patient'));

      expect(urlOf(guard())).toBe('/inicio');
    });
  });
});
