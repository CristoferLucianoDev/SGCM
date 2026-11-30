import { FieldPatterns } from '../../../shared/forms/place-error';

/** Códigos del motivo de una cancelación (obligatorio, demasiado largo o demasiado corto con poco aviso). */
export const REASON_CODES = /^Appointment\.(StatusReason|ShortNoticeReason)/;

/** Errores de POST y PUT .../availability-series y el campo del formulario al que corresponde cada `code`. */
export const SERIES_FIELDS: FieldPatterns = [
  [/^AvailabilitySeries\.(DaysRequired|InvalidDayOfWeek)$/, 'daysOfWeek'],
  [/^AvailabilitySeries\.TimeNotOnHour$/, 'startHour'],
  [/^AvailabilitySeries\.(InvalidTimeRange|DurationTooShort)$/, 'endHour'],
  [/^AvailabilitySeries\.StartDateInPast$/, 'startDate'],
  [/^AvailabilitySeries\.InvalidDateRange$/, 'endDate'],
  [REASON_CODES, 'reason'],
];

/** Errores de crear y de reprogramar un bloque y el campo del formulario al que corresponde cada `code`. */
export const BLOCK_FIELDS: FieldPatterns = [
  [/^Availability\.(StartsInPast|Holiday|OccurrenceDayChanged)$/, 'date'],
  [/^Availability\.NotOnHour$/, 'startHour'],
  [/^Availability\.(InvalidTimeRange|DurationTooShort)$/, 'endHour'],
];

/** Mensajes de las reglas de forma que el backend aplica a una serie y a un bloque. */
export const AVAILABILITY_RULES = {
  daysRequired: 'Debe elegir al menos un día de la semana.',
  endAfterStart: 'La hora de fin debe ser posterior a la de inicio.',
  blockEndAfterStart: 'El fin del bloque debe ser posterior a su inicio.',
  endDateBeforeStart: 'La fecha hasta no puede ser anterior a la fecha desde.',
  startHourRequired: 'Elige la hora de inicio.',
  endHourRequired: 'Elige la hora de fin.',
  startDateRequired: 'Elige la fecha desde.',
  dateRequired: 'Elige la fecha del bloque.',
} as const;
