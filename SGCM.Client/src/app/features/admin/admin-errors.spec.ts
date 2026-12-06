import { placeError } from '../../shared/forms/place-error';
import { DOCTOR_ACCOUNT_FIELDS, INSURER_FIELDS, SPECIALTY_FIELDS } from './admin-errors';

const error = (code: string | null, status = 400) => ({ status, code, message: 'Mensaje de la API.' });

describe('placeError', () => {
  it('ubica los errores de especialidad en su campo, incluido el 409 de nombre duplicado', () => {
    expect(placeError(error('Specialty.NameRequired'), SPECIALTY_FIELDS).field).toBe('name');
    expect(placeError(error('Specialty.NameTooLong'), SPECIALTY_FIELDS).field).toBe('name');
    expect(placeError(error('Specialty.NameAlreadyInUse', 409), SPECIALTY_FIELDS).field).toBe('name');
    expect(placeError(error('Specialty.DescriptionTooLong'), SPECIALTY_FIELDS).field).toBe('description');
  });

  it('ubica los errores de proveedor en su campo', () => {
    expect(placeError(error('InsuranceProvider.NameAlreadyInUse', 409), INSURER_FIELDS).field).toBe('name');
    expect(placeError(error('InsuranceProvider.ContactPhoneRequired'), INSURER_FIELDS).field).toBe('contactPhone');
    expect(placeError(error('Common.InvalidEmail'), INSURER_FIELDS).field).toBe('contactEmail');
    expect(placeError(error('InsuranceProvider.AddressTooLong'), INSURER_FIELDS).field).toBe('address');
    expect(placeError(error('InsuranceProvider.WebsiteInvalid'), INSURER_FIELDS).field).toBe('website');
  });

  it('ubica los errores del alta manual de médico en el campo del correo', () => {
    expect(placeError(error('Common.InvalidEmail'), DOCTOR_ACCOUNT_FIELDS).field).toBe('email');
    expect(placeError(error('User.EmailAlreadyInUse', 409), DOCTOR_ACCOUNT_FIELDS).field).toBe('email');
    expect(placeError(error(null, 403), DOCTOR_ACCOUNT_FIELDS).field).toBeNull();
  });

  it('manda arriba del formulario lo que no se identifica por su code', () => {
    expect(placeError(error('Specialty.NotFound', 404), SPECIALTY_FIELDS).field).toBeNull();
    expect(placeError(error('InsuranceProvider.NoFieldsProvided'), INSURER_FIELDS).field).toBeNull();
    expect(placeError(error(null, 0), INSURER_FIELDS).field).toBeNull();
  });

  it('conserva el mensaje de la API', () => {
    expect(placeError(error('Specialty.NameRequired'), SPECIALTY_FIELDS).message).toBe('Mensaje de la API.');
  });
});
