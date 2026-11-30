import { FormControl } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { placeError } from '../../shared/forms/place-error';
import { backendMaxLength, backendRequired, fieldError, passwordMaxLength, passwordRules } from '../acceso/auth-form';
import { CHANGE_PASSWORD_FIELDS, ChangePasswordApiService } from '../acceso/change-password/change-password-api.service';
import { toTimelineEntry } from './history/history';
import { PATIENT_PROFILE_FIELDS } from './patient-profile-errors';

const error = (code: string | null, status = 400) => ({ status, code, message: 'Mensaje de la API.' });

describe('ubicación de los errores del paciente por code', () => {
  it('perfil: teléfono, contacto de emergencia, seguro y póliza van en su campo', () => {
    expect(placeError(error('Patient.PhoneInvalid'), PATIENT_PROFILE_FIELDS).field).toBe('phoneNumber');
    expect(placeError(error('Patient.PhoneTooLong'), PATIENT_PROFILE_FIELDS).field).toBe('phoneNumber');
    expect(placeError(error('Patient.EmergencyContactPhoneInvalid'), PATIENT_PROFILE_FIELDS).field).toBe('emergencyContactPhone');
    expect(placeError(error('Patient.EmergencyContactNameTooLong'), PATIENT_PROFILE_FIELDS).field).toBe('emergencyContactName');
    expect(placeError(error('Patient.IncompleteEmergencyContact'), PATIENT_PROFILE_FIELDS).field).toBe('emergencyContactName');
    expect(placeError(error('Patient.AddressTooLong'), PATIENT_PROFILE_FIELDS).field).toBe('address');
    expect(placeError(error('Patient.InvalidInsuranceProvider'), PATIENT_PROFILE_FIELDS).field).toBe('insuranceProviderId');
    expect(placeError(error('Patient.PolicyNumberRequired'), PATIENT_PROFILE_FIELDS).field).toBe('policyNumber');
  });

  it('perfil: lo que no es de un campo va arriba del formulario', () => {
    expect(placeError(error('Patient.ProfileNotFound', 404), PATIENT_PROFILE_FIELDS).field).toBeNull();
  });

  it('cambio de contraseña: la actual y la nueva van en su campo', () => {
    expect(placeError(error('User.CurrentPasswordIncorrect'), CHANGE_PASSWORD_FIELDS).field).toBe('current');
    expect(placeError(error('User.CurrentPasswordRequired'), CHANGE_PASSWORD_FIELDS).field).toBe('current');
    expect(placeError(error('User.PasswordTooShort'), CHANGE_PASSWORD_FIELDS).field).toBe('next');
    expect(placeError(error('User.NewPasswordSameAsCurrent'), CHANGE_PASSWORD_FIELDS).field).toBe('next');
    expect(placeError(error('User.SessionInvalid', 401), CHANGE_PASSWORD_FIELDS).field).toBeNull();
  });
});

describe('validaciones que replican las del backend', () => {
  it('la contraseña nueva exige solo la longitud de Password: de 8 a 128 caracteres', () => {
    expect(passwordRules(new FormControl(''))).not.toBeNull();
    expect(passwordRules(new FormControl('1234567'))).not.toBeNull();
    expect(passwordRules(new FormControl('12345678'))).toBeNull();
    expect(passwordRules(new FormControl('sin mayuscula ni numero'))).toBeNull();
    expect(passwordMaxLength(new FormControl('x'.repeat(128)))).toBeNull();
    expect(passwordMaxLength(new FormControl('x'.repeat(129)))).not.toBeNull();
  });

  it('un dato obligatorio o demasiado largo muestra el mensaje del backend', () => {
    const phone = new FormControl('', [
      backendRequired('El teléfono del paciente es obligatorio.'),
      backendMaxLength(20, 'El teléfono no puede superar los 20 caracteres.'),
    ]);
    phone.markAsTouched();
    expect(fieldError(phone)).toBe('El teléfono del paciente es obligatorio.');

    phone.setValue('1'.repeat(21));
    expect(fieldError(phone)).toBe('El teléfono no puede superar los 20 caracteres.');

    phone.setValue('8095550100');
    expect(fieldError(phone)).toBeNull();
  });

  it('un obligatorio con solo espacios cuenta como vacío', () => {
    expect(backendRequired('Obligatorio.')(new FormControl('   '))).toEqual({ backend: 'Obligatorio.' });
  });
});

describe('ChangePasswordApiService', () => {
  it('cambia la contraseña con POST y la actual y la nueva', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);

    TestBed.inject(ChangePasswordApiService).change('Actual1234', 'Nueva1234').subscribe();

    const request = http.expectOne('/api/auth/change-password');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ currentPassword: 'Actual1234', newPassword: 'Nueva1234' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    http.verify();
  });
});

describe('toTimelineEntry', () => {
  const base = {
    appointmentId: 1, startsAt: '2026-12-04T14:00:00Z', endsAt: '2026-12-04T16:00:00Z', status: 'completed',
    doctorId: 3, doctorName: 'Dra. Laura Méndez', specialtyName: 'Cardiología', previousVersions: [],
  };

  it('muestra la fecha y la hora del negocio y la versión vigente del registro', () => {
    const entry = toTimelineEntry({
      ...base, hasMedicalRecord: true,
      currentVersion: { id: 1, diagnosis: 'Hipertensión', treatment: null, notes: null, createdAt: base.startsAt },
    });

    expect(entry.time).toBe('10:00 a 12:00');
    expect(entry.record).toEqual({ diagnosis: 'Hipertensión', treatment: 'Sin dato.', notes: 'Sin dato.', previousVersions: [] });
  });

  it('trae las versiones anteriores con su fecha, para el médico que atendió la cita', () => {
    const entry = toTimelineEntry({
      ...base, hasMedicalRecord: true,
      currentVersion: { id: 2, diagnosis: 'Hipertensión grado 1', treatment: null, notes: null, createdAt: base.startsAt },
      previousVersions: [{ id: 1, diagnosis: 'Presión elevada', treatment: 'Dieta', notes: null, createdAt: '2026-12-04T15:30:00Z' }],
    });

    const [version] = entry.record?.previousVersions ?? [];
    expect(entry.record?.previousVersions).toHaveLength(1);
    expect(version).toMatchObject({ diagnosis: 'Presión elevada', treatment: 'Dieta', notes: 'Sin dato.' });
    // Según la versión de ICU del entorno, el mes puede salir como "4 dic 2026" o "4 dic de 2026".
    expect(version.when).toMatch(/^4 dic (de )?2026, 11:30$/);
  });

  it('una consulta sin registro clínico queda sin registro', () => {
    expect(toTimelineEntry({ ...base, hasMedicalRecord: false, currentVersion: null }).record).toBeNull();
  });
});
