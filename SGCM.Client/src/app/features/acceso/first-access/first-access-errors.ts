/**
 * Campo del formulario al que corresponde cada `code` de error de validación de la API.
 * Los patrones se prueban en orden; un código que no coincide con ninguno se muestra arriba del formulario.
 */
const FIELD_BY_CODE: readonly (readonly [pattern: RegExp, field: string])[] = [
  [/^(Patient|Doctor)\.FirstName/, 'firstName'],
  [/^(Patient|Doctor)\.LastName/, 'lastName'],
  [/^Patient\.InvalidBirthDate$/, 'birthDate'],
  [/^Patient\.EmergencyContactName/, 'emergencyName'],
  [/^Patient\.IncompleteEmergencyContact$/, 'emergencyName'],
  [/^Patient\.EmergencyContactPhone/, 'emergencyPhone'],
  [/^Patient\.Phone/, 'phone'],
  [/^Patient\.Address/, 'address'],
  [/^Patient\.InvalidInsuranceProvider$/, 'insurerId'],
  [/^Patient\.PolicyNumber/, 'policyNumber'],
  [/^Doctor\.LicenseNumber/, 'license'],
  [/^Doctor\.PhoneNumber/, 'phone'],
  [/^Doctor\.(InvalidProvinceId|ProvinceNotFound)$/, 'provinceId'],
  [/^Doctor\.(InvalidMunicipalityId|MunicipalityNotFound|MunicipalityProvinceMismatch)$/, 'municipalityId'],
  [/^Doctor\.AddressLine/, 'address'],
  [/^Doctor\.InvalidConsultationFee$/, 'fee'],
  [/^Doctor\.InvalidYearsOfExperience$/, 'years'],
  [/^Doctor\.Biography/, 'bio'],
  [/^Doctor\.SpecialtyRequired$/, 'specialtyIds'],
  [/^User\.(PasswordTooShort|PasswordTooLong|PasswordUnchanged|NewPasswordSameAsCurrent)$/, 'newPassword'],
];

/** @returns El nombre del campo que explica el error, o `null` si hay que mostrarlo arriba del formulario. */
export function fieldForErrorCode(code: string | null): string | null {
  if (code === null) {
    return null;
  }
  return FIELD_BY_CODE.find(([pattern]) => pattern.test(code))?.[1] ?? null;
}
