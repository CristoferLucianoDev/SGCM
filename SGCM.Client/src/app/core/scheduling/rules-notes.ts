import { SchedulingRules } from './scheduling-rules.service';

function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? `${count} ${singular}` : `${count} ${pluralForm}`;
}

/** Nota con la duración mínima de un bloque, por ejemplo `El horario debe cubrir al menos 6 horas.` */
export function blockDurationNote(rules: SchedulingRules): string {
  return `El horario debe cubrir al menos ${plural(rules.minimumBlockDurationHours, 'hora', 'horas')}.`;
}

/**
 * Nota con la anticipación mínima y el horizonte para agendar, por ejemplo
 * `Puedes agendar con al menos 4 días de anticipación y hasta 90 días hacia adelante.`
 */
export function bookingWindowNote(rules: SchedulingRules): string {
  const horizon = plural(rules.bookingHorizonDays, 'día', 'días');
  if (rules.minimumBookingLeadDays <= 0) {
    return `Puedes agendar desde hoy y hasta ${horizon} hacia adelante.`;
  }
  const lead = plural(rules.minimumBookingLeadDays, 'día', 'días');
  return `Puedes agendar con al menos ${lead} de anticipación y hasta ${horizon} hacia adelante.`;
}
