import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AUTH_API, SESSION_MODE_COOKIE, SESSION_MODE_HEADER } from '../http/api-paths';
import { AuthService } from './auth.service';
import { fakeJwt } from './testing/fake-jwt';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('startSession', () => {
    it('adopta el access token y expone el rol y el paso pendiente de sus claims', () => {
      auth.startSession(fakeJwt('Patient', 'patient_profile'));

      expect(auth.isAuthenticated()).toBe(true);
      expect(auth.role()).toBe('Patient');
      expect(auth.pendingStep()).toBe('patient_profile');
    });

    it('cambia el paso pendiente cuando llega una sesión nueva, sin pedir otra renovación', () => {
      auth.startSession(fakeJwt('Doctor', 'change_password'));
      expect(auth.pendingStep()).toBe('change_password');

      auth.startSession(fakeJwt('Doctor', 'doctor_profile'));
      expect(auth.pendingStep()).toBe('doctor_profile');

      auth.startSession(fakeJwt('Doctor'));
      expect(auth.pendingStep()).toBeNull();
      http.expectNone(AUTH_API.refresh);
    });

    it('actualiza el token que usa el interceptor', () => {
      const token = fakeJwt('Patient');

      auth.startSession(token);

      expect(auth.token()).toBe(token);
    });

    it('trata un token sin rol válido como sin sesión', () => {
      auth.startSession('no-es-un-jwt');

      expect(auth.isAuthenticated()).toBe(false);
      expect(auth.pendingStep()).toBeNull();
    });
  });

  describe('takeRedirectUrl', () => {
    it('devuelve la URL guardada con sus query params y la borra', () => {
      auth.redirectUrl = '/agendar?medico=3';

      expect(auth.takeRedirectUrl()).toBe('/agendar?medico=3');
      expect(auth.takeRedirectUrl()).toBeNull();
    });
  });

  describe('clearSession', () => {
    it('descarta la sesión en el navegador', () => {
      auth.startSession(fakeJwt('Administrator'));

      auth.clearSession();

      expect(auth.isAuthenticated()).toBe(false);
      expect(auth.token()).toBeNull();
    });
  });

  describe('login', () => {
    it('envía el modo cookie y adopta la sesión con su paso pendiente', () => {
      const token = fakeJwt('Doctor', 'change_password');
      let outcome: unknown;

      auth.login('medico@correo.com', 'Clave123').subscribe((value) => (outcome = value));
      const request = http.expectOne(AUTH_API.login);
      expect(request.request.headers.get(SESSION_MODE_HEADER)).toBe(SESSION_MODE_COOKIE);
      request.flush({ requiresTwoFactor: false, accessToken: token, pendingStep: 'change_password' });

      expect(outcome).toEqual({ requiresTwoFactor: false, pendingStep: 'change_password' });
      expect(auth.pendingStep()).toBe('change_password');
    });

    it('no abre sesión cuando falta el segundo factor', () => {
      auth.login('a@correo.com', 'Clave123').subscribe();

      http.expectOne(AUTH_API.login).flush({ requiresTwoFactor: true, accessToken: null, pendingStep: null });

      expect(auth.isAuthenticated()).toBe(false);
    });
  });

  describe('refresh', () => {
    it('comparte una sola petición entre llamadas simultáneas y adopta el token nuevo', () => {
      const token = fakeJwt('Patient');
      const received: string[] = [];

      auth.refresh().subscribe((value) => received.push(value));
      auth.refresh().subscribe((value) => received.push(value));
      http.expectOne(AUTH_API.refresh).flush({ accessToken: token, pendingStep: null });

      expect(received).toEqual([token, token]);
      expect(auth.token()).toBe(token);
    });
  });

  describe('logout', () => {
    it('limpia la sesión local aunque el servidor falle', () => {
      auth.startSession(fakeJwt('Patient'));

      auth.logout().subscribe();
      http.expectOne(AUTH_API.logout).flush(null, { status: 500, statusText: 'Error' });

      expect(auth.isAuthenticated()).toBe(false);
    });
  });
});
