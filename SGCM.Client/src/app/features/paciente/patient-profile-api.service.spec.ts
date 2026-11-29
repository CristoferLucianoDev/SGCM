import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PatientProfile, PatientProfileForm } from './paciente.models';
import { PatientProfileApiService } from './patient-profile-api.service';

describe('PatientProfileApiService', () => {
  let api: PatientProfileApiService;
  let http: HttpTestingController;
  const saved: PatientProfile = {
    email: 'ana@correo.com', firstName: 'Ana', lastName: 'Pérez', birthDate: '1990-05-17', phoneNumber: '8095550100',
    address: 'Calle 1', emergencyContactName: null, emergencyContactPhone: null,
    insuranceProvider: { id: 5, name: 'ARS Humano' }, policyNumber: 'POL-1',
  };
  const unchanged: PatientProfileForm = {
    phoneNumber: '8095550100', address: 'Calle 1', emergencyContactName: '', emergencyContactPhone: '',
    insuranceProviderId: 5, policyNumber: 'POL-1',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(PatientProfileApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('hasChanges', () => {
    it('sin cambios no hay nada que enviar, aunque haya espacios sobrantes', () => {
      expect(api.hasChanges(saved, unchanged)).toBe(false);
      expect(api.hasChanges(saved, { ...unchanged, phoneNumber: ' 8095550100 ', address: ' Calle 1' })).toBe(false);
    });

    it('detecta cada dato editable', () => {
      expect(api.hasChanges(saved, { ...unchanged, phoneNumber: '8095550999' })).toBe(true);
      expect(api.hasChanges(saved, { ...unchanged, address: '' })).toBe(true);
      expect(api.hasChanges(saved, { ...unchanged, emergencyContactName: 'Luis', emergencyContactPhone: '809' })).toBe(true);
      expect(api.hasChanges(saved, { ...unchanged, insuranceProviderId: 6 })).toBe(true);
      expect(api.hasChanges(saved, { ...unchanged, policyNumber: 'POL-2' })).toBe(true);
    });

    it('quitar el seguro es un cambio', () => {
      expect(api.hasChanges(saved, { ...unchanged, insuranceProviderId: null, policyNumber: '' })).toBe(true);
    });
  });

  describe('buildUpdate', () => {
    it('manda los opcionales vacíos como null, que es como la API los quita', () => {
      expect(api.buildUpdate({ ...unchanged, address: '  ', emergencyContactName: '', emergencyContactPhone: '' })).toEqual({
        phoneNumber: '8095550100', address: null, emergencyContactName: null, emergencyContactPhone: null,
        insuranceProviderId: 5, policyNumber: 'POL-1',
      });
    });

    it('sin proveedor no lleva póliza', () => {
      expect(api.buildUpdate({ ...unchanged, insuranceProviderId: null, policyNumber: 'POL-9' }).policyNumber).toBeNull();
    });
  });

  it('guarda con PUT y el cuerpo armado', () => {
    api.update({ ...unchanged, phoneNumber: ' 8095550999 ' }).subscribe();

    const request = http.expectOne('/api/patients/me');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.phoneNumber).toBe('8095550999');
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('propaga el 400 de teléfono inválido para ubicarlo en su campo', () => {
    let code: string | null = null;

    api.update(unchanged).subscribe({ error: (e: { error: { code: string } }) => (code = e.error.code) });
    http.expectOne('/api/patients/me').flush(
      { title: 'El teléfono no es un número válido.', code: 'Patient.PhoneInvalid' },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(code).toBe('Patient.PhoneInvalid');
  });

  it('lee el perfil y el historial médico', () => {
    api.get().subscribe();
    api.medicalHistory().subscribe();

    http.expectOne('/api/patients/me').flush(saved);
    http.expectOne('/api/patients/me/medical-history').flush({ patientId: 1, entries: [] });
  });
});
