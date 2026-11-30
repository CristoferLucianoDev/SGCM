import { FieldPatterns } from '../../shared/forms/place-error';

/** Errores de PUT /api/patients/me y el campo del formulario de perfil al que corresponde cada `code`. */
export const PATIENT_PROFILE_FIELDS: FieldPatterns = [
  [/^Patient\.EmergencyContactPhone/, 'emergencyContactPhone'],
  [/^Patient\.(EmergencyContactName|IncompleteEmergencyContact)/, 'emergencyContactName'],
  [/^Patient\.Phone/, 'phoneNumber'],
  [/^Patient\.Address/, 'address'],
  [/^Patient\.InvalidInsuranceProvider$/, 'insuranceProviderId'],
  [/^Patient\.PolicyNumber/, 'policyNumber'],
];

/** Mensajes y límites de los value objects del backend para los datos editables del perfil. */
export const PROFILE_RULES = {
  phoneMax: 20,
  addressMax: 250,
  emergencyNameMax: 150,
  emergencyPhoneMax: 20,
  policyMax: 50,
  phoneRequired: 'El teléfono del paciente es obligatorio.',
  phoneTooLong: 'El teléfono no puede superar los 20 caracteres.',
  addressTooLong: 'La dirección no puede superar los 250 caracteres.',
  emergencyNameTooLong: 'El nombre del contacto de emergencia no puede superar los 150 caracteres.',
  emergencyPhoneTooLong: 'El teléfono de emergencia no puede superar los 20 caracteres.',
  incompleteEmergency: 'El contacto de emergencia debe incluir nombre y teléfono.',
  policyRequired: 'Debe proporcionar un número de póliza cuando selecciona un seguro médico.',
  policyTooLong: 'El número de póliza no puede superar los 50 caracteres.',
} as const;
