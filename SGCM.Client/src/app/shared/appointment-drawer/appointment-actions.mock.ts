import { ToastType } from '../../core/ui/toast.service';
import { ConfirmPresetKey } from '../mock/confirm-presets.mock';
import { AppointmentStatus } from '../status/appointment-status';
import { DrawerRole } from './appointment-detail';

/** Qué ocurre al pulsar una acción del panel de detalle. */
export type DrawerEffect =
  | { readonly kind: 'navigate'; readonly url: string }
  | { readonly kind: 'toast'; readonly toast: readonly [type: ToastType, title: string, message: string] }
  | { readonly kind: 'confirm'; readonly preset: ConfirmPresetKey }
  | { readonly kind: 'none' };

export interface DrawerAction {
  readonly label: string;
  readonly variant: 'primary' | 'ghost' | 'danger';
  readonly effect: DrawerEffect;
}

export interface DrawerActionSet {
  readonly actions: readonly DrawerAction[];
  readonly rule?: string;
}

/** Clave de acciones: el estado de la cita, o `live` para la consulta del médico en curso. */
type ActionKey = AppointmentStatus | 'live';

const RESCHEDULE: DrawerAction = { label: 'Reprogramar', variant: 'ghost', effect: { kind: 'none' } };
const SCHEDULE_ANOTHER: DrawerAction = {
  label: 'Agendar otra cita', variant: 'primary', effect: { kind: 'navigate', url: '/agendar' },
};
const PATIENT_RULE = 'Puedes reprogramar hasta 48 horas antes y cancelar hasta 24 horas antes.';

/**
 * Acciones disponibles según AppointmentAction y las reglas de SchedulingOptions. Son datos de
 * ejemplo: cada efecto se reemplazará por la llamada a la API correspondiente.
 */
export const DRAWER_ACTIONS: Readonly<Record<DrawerRole, Readonly<Partial<Record<ActionKey, DrawerActionSet>>>>> = {
  patient: {
    pendiente: {
      actions: [RESCHEDULE, { label: 'Cancelar cita', variant: 'danger', effect: { kind: 'confirm', preset: 'cancel-patient' } }],
      rule: PATIENT_RULE,
    },
    confirmada: {
      actions: [RESCHEDULE, { label: 'Cancelar cita', variant: 'danger', effect: { kind: 'confirm', preset: 'cancel-patient' } }],
      rule: PATIENT_RULE,
    },
    completada: { actions: [{ label: 'Ver historial médico', variant: 'ghost', effect: { kind: 'navigate', url: '/historial' } }] },
    cancelada: { actions: [SCHEDULE_ANOTHER] },
    rechazada: { actions: [SCHEDULE_ANOTHER] },
  },
  doctor: {
    pendiente: {
      actions: [
        { label: 'Confirmar', variant: 'primary', effect: { kind: 'toast', toast: ['success', 'Cita confirmada', 'Le enviamos un correo al paciente.'] } },
        { label: 'Rechazar', variant: 'danger', effect: { kind: 'confirm', preset: 'reject' } },
        RESCHEDULE,
      ],
      rule: 'Tienes 48 horas desde la solicitud para responder; si no, vence sola.',
    },
    confirmada: {
      actions: [
        RESCHEDULE,
        { label: 'Enviar recordatorio', variant: 'ghost', effect: { kind: 'toast', toast: ['info', 'Recordatorio programado', 'El paciente lo recibirá por correo.'] } },
        { label: 'Cancelar cita', variant: 'danger', effect: { kind: 'confirm', preset: 'cancel-doctor' } },
        { label: 'Ver historial del paciente', variant: 'ghost', effect: { kind: 'navigate', url: '/historial' } },
      ],
      rule: 'Si cancelas con menos de 6 horas de aviso, el motivo debe tener al menos 30 palabras.',
    },
    live: {
      actions: [
        { label: 'Registrar historial', variant: 'primary', effect: { kind: 'navigate', url: '/historial' } },
        { label: 'Extender 1 hora', variant: 'ghost', effect: { kind: 'toast', toast: ['warning', 'No se puede extender', 'Tienes otra cita a las 13:00.'] } },
        { label: 'Completar cita', variant: 'ghost', effect: { kind: 'toast', toast: ['success', 'Cita completada', 'Ya no aparecerá como pendiente en tu agenda.'] } },
      ],
      rule: 'La consulta está en curso. Puedes extenderla durante la primera hora si tienes el tiempo libre.',
    },
    completada: { actions: [{ label: 'Ver o corregir historial', variant: 'ghost', effect: { kind: 'navigate', url: '/historial' } }] },
    cancelada: { actions: [] },
    rechazada: { actions: [] },
  },
};
