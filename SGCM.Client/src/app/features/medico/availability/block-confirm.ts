import { formatShortDate, formatTimeRange } from '../../../core/time/business-time';
import { ConfirmOptions } from '../../../core/ui/confirm.service';
import { REASON_CODES } from './availability-errors';
import { appointmentsCount } from './availability-format';
import { AffectedAppointments } from './availability.models';

/** Qué se le hace al bloque: cerrarlo o moverlo a otro horario. */
export type BlockChange = 'close' | 'move';

const TEXTS: Readonly<Record<BlockChange, { title: string; confirm: string; loading: string; plain: string; effect: string }>> = {
  close: {
    title: '¿Cerrar este bloque?',
    confirm: 'Cerrar bloque',
    loading: 'Cerrando bloque',
    plain: 'El bloque dejará de ofrecer horarios de inmediato. Esta acción no se puede deshacer.',
    effect: 'por el cierre',
  },
  move: {
    title: '¿Mover este bloque?',
    confirm: 'Mover bloque',
    loading: 'Moviendo bloque',
    plain: 'El bloque pasará al horario nuevo.',
    effect: 'por el cambio de horario',
  },
};

/** Pares paciente y fecha y hora de cada cita afectada, para que el médico revise antes de confirmar. */
export function affectedRows(affected: AffectedAppointments): readonly (readonly [string, string])[] {
  return affected.appointments.map((item) => [
    item.patientName,
    `${formatShortDate(item.startsAt)}, ${formatTimeRange(item.startsAt, item.endsAt)}`,
  ]);
}

/**
 * Confirmación de cerrar o mover un bloque. Con citas afectadas muestra cuáles son y pide el motivo, con la
 * advertencia de poco aviso si la API la indica; sin ellas pide solo la confirmación. Lo que se exige del motivo lo
 * decide la API: aquí solo se muestra.
 *
 * @param change Qué se le hace al bloque.
 * @param blockLabel Descripción del bloque, por ejemplo `jueves 3 dic, 8:00 a 16:00`.
 * @param affected Aviso previo de la API.
 * @param action Operación que se ejecuta al confirmar; recibe el motivo.
 */
export function buildBlockConfirm(
  change: BlockChange,
  blockLabel: string,
  affected: AffectedAppointments,
  action: (reason: string) => Promise<void>,
): ConfirmOptions {
  const texts = TEXTS[change];
  const hasAffected = affected.count > 0;
  const reasonHint = affected.isShortNotice
    ? `Una cita empieza en menos de ${affected.shortNoticeThresholdHours} horas: escribe al menos ${affected.minimumShortNoticeWords} palabras.`
    : 'Cada paciente recibe este motivo por correo.';

  return {
    icon: 'm-calendar-x',
    title: texts.title,
    text: hasAffected
      ? `Se cancelarán ${appointmentsCount(affected.count)} ${texts.effect} y avisaremos a cada paciente por correo.`
      : texts.plain,
    data: [['Bloque', blockLabel], ...affectedRows(affected)],
    reason: affected.isReasonRequired ? { label: 'Motivo', hint: reasonHint, errorCodes: REASON_CODES } : undefined,
    confirmLabel: texts.confirm,
    loadingLabel: texts.loading,
    tone: hasAffected || change === 'close' ? 'danger' : 'primary',
    action,
  };
}
