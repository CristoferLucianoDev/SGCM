import { FieldPatterns } from '../../../shared/forms/place-error';

/** Errores de GET y POST .../appointment-reports y el campo del formulario al que corresponde cada `code`. */
export const REPORT_FIELDS: FieldPatterns = [
  [/^Report\.DateRangeRequired$/, 'from'],
  [/^Report\.InvalidDateRange$/, 'to'],
  [/^Report\.InvalidType$/, 'type'],
  [/^Report\.InvalidStatus$/, 'status'],
  [/^Report\.PatientNameTooLong$/, 'patientName'],
  [/^Report\.InvalidSpecialtyId$/, 'specialtyId'],
];

/** Reglas de forma del backend para los criterios del reporte. */
export const REPORT_RULES = {
  patientNameMax: 201,
  dateRangeRequired: 'El rango de fechas es obligatorio.',
  invalidDateRange: 'La fecha inicial no puede ser posterior a la fecha final.',
  patientNameTooLong: 'El nombre del paciente no puede superar los 201 caracteres.',
} as const;
