import { PendingStep } from '../../../core/auth/session.models';

export type StepState = 'done' | 'current' | 'next';

export interface OnboardingConfig {
  readonly count: string;
  readonly title: string;
  readonly description: string;
  readonly steps: readonly (readonly [label: string, state: StepState])[];
}

/** Textos y pasos del asistente de primer acceso según el paso pendiente de la sesión. */
export const ONBOARDING: Readonly<Record<PendingStep, OnboardingConfig>> = {
  patient_profile: {
    count: 'Paso 3 de 3',
    title: 'Completa tu perfil',
    description: 'Necesitamos estos datos para que puedas agendar tus citas.',
    steps: [['Crear tu cuenta', 'done'], ['Confirmar tu correo', 'done'], ['Completar tu perfil', 'current']],
  },
  change_password: {
    count: 'Paso 1 de 2',
    title: 'Cambia tu contraseña temporal',
    description: 'Tu cuenta se creó con una contraseña temporal. Elige una nueva para continuar.',
    steps: [['Cambiar tu contraseña', 'current'], ['Completar tu perfil profesional', 'next']],
  },
  doctor_profile: {
    count: 'Paso 2 de 2',
    title: 'Completa tu perfil profesional',
    description: 'Esta es la información que verán los pacientes al buscarte.',
    steps: [['Cambiar tu contraseña', 'done'], ['Completar tu perfil profesional', 'current']],
  },
};

export const INSURERS: readonly string[] = ['Sin seguro', 'ARS Humano', 'ARS Universal', 'SeNaSa'];
export const NO_INSURANCE = 'Sin seguro';
export const PROVINCES: readonly string[] = ['Distrito Nacional', 'Santiago'];
export const MUNICIPALITIES: readonly string[] = ['Santo Domingo de Guzmán'];
export const SPECIALTIES: readonly { readonly name: string; readonly selected: boolean }[] = [
  { name: 'Cardiología', selected: true },
  { name: 'Medicina interna', selected: true },
  { name: 'Dermatología', selected: false },
  { name: 'Endocrinología', selected: false },
];

/** Datos de ejemplo con los que el prototipo prellena los formularios. */
export const PATIENT_PROFILE_MOCK = {
  firstName: 'María', lastName: 'Rodríguez', birthDate: '1988-04-17', phone: '809-555-0142',
};
export const DOCTOR_PROFILE_MOCK = {
  firstName: 'Laura', lastName: 'Méndez', license: 'EXQ-20418', phone: '809-555-0101',
  address: 'Av. Abraham Lincoln 1003, Piantini', fee: 3500, experience: 14,
  bio: 'Cardióloga clínica con enfoque en hipertensión y prevención cardiovascular.',
};
