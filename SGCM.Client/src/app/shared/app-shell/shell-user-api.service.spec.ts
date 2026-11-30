import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ShellUser, ShellUserApiService } from './shell-user-api.service';

describe('ShellUserApiService', () => {
  let service: ShellUserApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ShellUserApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('el médico se muestra con su nombre real y sus iniciales', () => {
    let user: ShellUser | undefined;
    service.load('Doctor').subscribe((value) => (user = value));

    http.expectOne('/api/doctors/me/profile').flush({ firstName: 'Laura', lastName: 'Méndez' });

    expect(user).toEqual({ initials: 'LM', name: 'Laura Méndez', roleLabel: 'Médico' });
  });

  it('el paciente se lee de su propio perfil', () => {
    let user: ShellUser | undefined;
    service.load('Patient').subscribe((value) => (user = value));

    http.expectOne('/api/patients/me').flush({ firstName: 'María', lastName: 'Rodríguez' });

    expect(user).toEqual({ initials: 'MR', name: 'María Rodríguez', roleLabel: 'Paciente' });
  });

  it('el administrador no tiene perfil: no llama a la API', () => {
    let user: ShellUser | undefined;
    service.load('Administrator').subscribe((value) => (user = value));

    expect(user?.roleLabel).toBe('Administrador');
    http.expectNone(() => true);
  });

  it('si el perfil falla, el menú queda con solo el rol', () => {
    let user: ShellUser | undefined;
    service.load('Doctor').subscribe((value) => (user = value));

    http.expectOne('/api/doctors/me/profile').flush(null, { status: 500, statusText: 'Error' });

    expect(user).toEqual(service.roleOnly('Doctor'));
    expect(user?.name).toBe('Médico');
  });
});
