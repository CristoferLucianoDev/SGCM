import { FieldPatterns } from '../../../shared/forms/place-error';

/** Errores de POST y PUT .../reminder-templates y el campo del formulario al que corresponde cada `code`. */
export const TEMPLATE_FIELDS: FieldPatterns = [
  [/^ReminderTemplate\.Name/, 'name'],
  [/^ReminderTemplate\.Subject/, 'subject'],
  [/^ReminderTemplate\.(Body|UnknownVariable)/, 'bodyTemplate'],
];

/** Límites y mensajes de las reglas de forma del backend para una plantilla. */
export const TEMPLATE_RULES = {
  nameMax: 100,
  subjectMax: 200,
  bodyMax: 2000,
  nameRequired: 'El nombre de la plantilla es obligatorio.',
  nameTooLong: 'El nombre de la plantilla no puede superar 100 caracteres.',
  subjectRequired: 'El asunto de la plantilla es obligatorio.',
  subjectTooLong: 'El asunto de la plantilla no puede superar 200 caracteres.',
  bodyRequired: 'El cuerpo de la plantilla es obligatorio.',
  bodyTooLong: 'El cuerpo de la plantilla no puede superar 2000 caracteres.',
} as const;
