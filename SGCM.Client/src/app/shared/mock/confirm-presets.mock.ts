import { ConfirmOptions } from '../../core/ui/confirm.service';
import { ToastType } from '../../core/ui/toast.service';

export interface ConfirmPreset {
  readonly options: ConfirmOptions;
  /** Aviso que se muestra al confirmar. `{name}` se reemplaza por el nombre del elemento. */
  readonly toast: readonly [type: ToastType, title: string, message: string];
}

/**
 * Confirmaciones de las pantallas que todavía no se conectan a la API. Cuando cada acción tenga su
 * endpoint, se reemplaza la clave por una llamada a `ConfirmService` con la operación real en
 * `action`, sin tocar el HTML de las pantallas.
 */
export const CONFIRM_PRESETS = {
  'cancel-patient': {
    options: {
      icon: 'm-calendar-x', title: '¿Cancelar esta cita?',
      text: 'Le avisaremos al médico y el horario quedará libre. Esta acción no se puede deshacer.',
      reason: { label: 'Motivo (opcional)' },
      confirmLabel: 'Cancelar cita', loadingLabel: 'Cancelando',
    },
    toast: ['success', 'Cita cancelada', 'Le avisamos al médico.'],
  },
  'cancel-doctor': {
    options: {
      icon: 'm-calendar-x', title: '¿Cancelar esta cita?',
      text: 'Le avisaremos al paciente por correo. Esta acción no se puede deshacer.',
      reason: { label: 'Motivo', hint: 'Si faltan menos de 6 horas para la cita, escribe al menos 30 palabras.' },
      confirmLabel: 'Cancelar cita', loadingLabel: 'Cancelando',
    },
    toast: ['success', 'Cita cancelada', 'Le avisamos al paciente.'],
  },
  reject: {
    options: {
      icon: 'm-calendar-x', title: '¿Rechazar esta solicitud?',
      text: 'Le avisaremos al paciente por correo y el horario quedará libre.',
      reason: { label: 'Motivo del rechazo (opcional)' },
      confirmLabel: 'Rechazar', loadingLabel: 'Rechazando',
    },
    toast: ['info', 'Solicitud rechazada', 'Le avisamos al paciente por correo.'],
  },
  'close-block': {
    options: {
      icon: 'm-calendar-x', title: '¿Cerrar el bloque del jueves 3?',
      text: 'Se cancelarán 2 citas activas y se avisará a los pacientes. Esta acción no se puede deshacer.',
      confirmLabel: 'Cerrar bloque', loadingLabel: 'Cerrando bloque',
    },
    toast: ['error', 'No se pudo cerrar el bloque', 'El motivo debe tener al menos 30 palabras.'],
  },
  'identity-patient': {
    options: {
      icon: 'm-user-check', tone: 'primary', title: 'Confirma tus datos',
      text: 'Revisa que estén correctos. Después de guardar no podrás cambiarlos.',
      data: [['Nombre', 'María Rodríguez'], ['Fecha de nacimiento', '17 de abril de 1988']],
      confirmLabel: 'Guardar perfil', cancelLabel: 'Corregir', loadingLabel: 'Guardando',
    },
    toast: ['success', 'Perfil guardado', 'Ya puedes empezar a usar SGCM.'],
  },
  'identity-doctor': {
    options: {
      icon: 'm-user-check', tone: 'primary', title: 'Confirma tus datos',
      text: 'Revisa que estén correctos. Después de guardar no podrás cambiarlos.',
      data: [['Nombre', 'Laura Méndez'], ['Licencia', 'EXQ-20418']],
      confirmLabel: 'Guardar perfil', cancelLabel: 'Corregir', loadingLabel: 'Guardando',
    },
    toast: ['success', 'Perfil guardado', 'Ya puedes empezar a usar SGCM.'],
  },
  'remove-specialty': {
    options: {
      icon: 'm-trash', title: '¿Quitar {name}?',
      text: 'Los pacientes dejarán de encontrarte en esta especialidad.',
      confirmLabel: 'Quitar', loadingLabel: 'Quitando',
    },
    toast: ['success', 'Especialidad quitada', 'Ya no apareces en las búsquedas de {name}.'],
  },
  'remove-insurance': {
    options: {
      icon: 'm-trash', title: '¿Quitar tu seguro?',
      text: 'Tu perfil quedará sin proveedor ni número de póliza.',
      confirmLabel: 'Quitar seguro', loadingLabel: 'Quitando',
    },
    toast: ['success', 'Seguro quitado', 'Tu perfil ya no tiene proveedor de seguro.'],
  },
  'deactivate-template': {
    options: {
      icon: 'm-trash', title: '¿Desactivar esta plantilla?',
      text: 'Ya no podrás usarla en nuevos recordatorios. Los recordatorios programados no cambian.',
      confirmLabel: 'Desactivar', loadingLabel: 'Desactivando',
    },
    toast: ['success', 'Plantilla desactivada', 'Ya no aparece en tus plantillas.'],
  },
} as const satisfies Record<string, ConfirmPreset>;

export type ConfirmPresetKey = keyof typeof CONFIRM_PRESETS;
