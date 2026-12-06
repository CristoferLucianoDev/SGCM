import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DoctorAccount } from '../admin.models';
import { DoctorAccountsApiService } from './doctor-accounts-api.service';

describe('DoctorAccountsApiService', () => {
  let api: DoctorAccountsApiService;
  let http: HttpTestingController;
  const account: DoctorAccount = { userId: 4, email: 'medico1@sgcm.com.do', temporaryPassword: 'sgcm#0001' };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(DoctorAccountsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('crea la cuenta automática sin enviar datos y devuelve la cuenta', () => {
    let created: DoctorAccount | undefined;

    api.createAutomatic().subscribe((value) => (created = value));
    const request = http.expectOne('/api/doctor-accounts/automatic');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(account);

    expect(created).toEqual(account);
  });

  it('crea la cuenta manual con el correo recortado', () => {
    let created: DoctorAccount | undefined;

    api.createManual('  ana@clinica.com ').subscribe((value) => (created = value));
    const request = http.expectOne('/api/doctor-accounts/manual');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'ana@clinica.com' });
    request.flush({ ...account, email: 'ana@clinica.com', temporaryPassword: 'Kq7#mPz2vXr9' });

    expect(created?.temporaryPassword).toBe('Kq7#mPz2vXr9');
  });
});
