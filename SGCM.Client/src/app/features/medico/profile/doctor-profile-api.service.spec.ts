import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DOCTOR_PROFILE_RULES, feeProblem, yearsProblem } from './doctor-profile-errors';
import { DoctorProfileApiService } from './doctor-profile-api.service';
import { DoctorProfileUpdate, MyDoctorProfile } from './doctor-profile.models';

const PROFILE: MyDoctorProfile = {
  email: 'laura@correo.com', firstName: 'Laura', lastName: 'Méndez', licenseNumber: 'EXQ-1', phoneNumber: '809-555-0101',
  province: { id: 1, name: 'Distrito Nacional' }, municipality: { id: 11, name: 'Santo Domingo de Guzmán' },
  addressLine: 'Av. Lincoln 1003', consultationFee: 3500, yearsOfExperience: 14, biography: 'Cardióloga.',
  specialties: [{ id: 1, name: 'Cardiología', isActive: true }],
};

const FORM: DoctorProfileUpdate = {
  phoneNumber: '809-555-0101', provinceId: 1, municipalityId: 11, addressLine: 'Av. Lincoln 1003', consultationFee: 3500,
  yearsOfExperience: 14, biography: 'Cardióloga.',
};

describe('DoctorProfileApiService', () => {
  let api: DoctorProfileApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(DoctorProfileApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('carga el perfil propio', () => {
    api.get().subscribe();

    http.expectOne('/api/doctors/me/profile').flush(PROFILE);
  });

  it('guarda solo los datos editables, con los textos recortados y los números como números', () => {
    api.update({ ...FORM, phoneNumber: ' 809-555-0199 ', addressLine: ' Otra calle ', biography: ' Bio ', consultationFee: 4000.5 }).subscribe();

    const request = http.expectOne('/api/doctors/me/profile');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      phoneNumber: '809-555-0199', provinceId: 1, municipalityId: 11, addressLine: 'Otra calle', consultationFee: 4000.5,
      yearsOfExperience: 14, biography: 'Bio',
    });
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('agrega y quita especialidades por su id', () => {
    api.addSpecialty(3).subscribe();
    api.removeSpecialty(2).subscribe();

    const add = http.expectOne('/api/doctors/me/specialties/3');
    expect(add.request.method).toBe('POST');
    add.flush(null, { status: 204, statusText: 'No Content' });
    const remove = http.expectOne('/api/doctors/me/specialties/2');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('sin cambios no hay nada que enviar, aunque los textos tengan espacios de más', () => {
    expect(api.hasChanges(PROFILE, FORM)).toBe(false);
    expect(api.hasChanges(PROFILE, { ...FORM, phoneNumber: ' 809-555-0101 ', biography: ' Cardióloga. ' })).toBe(false);
  });

  it('cualquier dato distinto cuenta como cambio', () => {
    expect(api.hasChanges(PROFILE, { ...FORM, phoneNumber: '809-555-0000' })).toBe(true);
    expect(api.hasChanges(PROFILE, { ...FORM, provinceId: 2 })).toBe(true);
    expect(api.hasChanges(PROFILE, { ...FORM, municipalityId: 12 })).toBe(true);
    expect(api.hasChanges(PROFILE, { ...FORM, consultationFee: 3600 })).toBe(true);
    expect(api.hasChanges(PROFILE, { ...FORM, yearsOfExperience: 15 })).toBe(true);
  });
});

describe('reglas de forma del perfil', () => {
  it('la tarifa admite de 0 a 99999999.99 con hasta dos decimales', () => {
    expect(feeProblem('0')).toBeNull();
    expect(feeProblem('3500.5')).toBeNull();
    expect(feeProblem('99999999.99')).toBeNull();
    expect(feeProblem('12.345')).toBe(DOCTOR_PROFILE_RULES.feeInvalid);
    expect(feeProblem('100000000')).toBe(DOCTOR_PROFILE_RULES.feeInvalid);
    expect(feeProblem('-1')).toBe(DOCTOR_PROFILE_RULES.feeInvalid);
    expect(feeProblem('')).toBe(DOCTOR_PROFILE_RULES.feeInvalid);
  });

  it('los años de experiencia son un entero no negativo', () => {
    expect(yearsProblem('0')).toBeNull();
    expect(yearsProblem('14')).toBeNull();
    expect(yearsProblem('-2')).toBe(DOCTOR_PROFILE_RULES.yearsInvalid);
    expect(yearsProblem('2.5')).toBe(DOCTOR_PROFILE_RULES.yearsNotInteger);
    expect(yearsProblem('')).toBe(DOCTOR_PROFILE_RULES.yearsNotInteger);
  });
});
