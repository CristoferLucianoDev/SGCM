export interface ReminderTemplate {
  readonly name: string;
  readonly subject: string;
}

/**
 * Los marcadores `{paciente}`, `{medico}`, `{fecha}` y `{hora}` van en datos y no en el HTML porque
 * las llaves tienen significado en las plantillas de Angular.
 */
export const REMINDER_TEMPLATES: readonly ReminderTemplate[] = [
  { name: 'Ayuno para análisis', subject: 'Prepárate para tu cita del {fecha}' },
  { name: 'Traer estudios previos', subject: 'Lleva tus resultados el {fecha}' },
  { name: 'Llegar 15 minutos antes', subject: 'Tu cita con {medico}' },
];

export const NEW_TEMPLATE_BODY = 'Hola {paciente}, te recordamos tu cita del {fecha} a las {hora}.';
export const TEMPLATE_PLACEHOLDERS_HINT = 'Puedes usar {paciente}, {medico}, {fecha} y {hora}.';
