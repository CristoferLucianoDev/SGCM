/**
 * Rutas de la API. Son relativas al origen: en local las atiende el proxy de `ng serve` y en
 * Netlify la redirección /api/*, así el navegador siempre ve la API en el mismo origen y las
 * cookies de sesión no cruzan dominios.
 */
export const API_PREFIX = '/api/';

export const AUTH_API = {
  login: '/api/auth/login',
  refresh: '/api/auth/refresh',
  logout: '/api/auth/logout',
  changeTemporaryPassword: '/api/auth/change-temporary-password',
} as const;

export const ACCOUNTS_API = {
  register: '/api/accounts/register',
  resendConfirmation: '/api/accounts/resend-confirmation',
  confirmEmail: '/api/accounts/confirm-email',
  forgotPassword: '/api/accounts/forgot-password',
  resetPassword: '/api/accounts/reset-password',
} as const;

export const PATIENT_PROFILE_API = '/api/patients/profile';
export const DOCTOR_PROFILE_API = '/api/doctors/profile';

/** Endpoints que completan el perfil y devuelven una sesión nueva. */
export const PROFILE_COMPLETION_API = [PATIENT_PROFILE_API, DOCTOR_PROFILE_API] as const;

/** Endpoints públicos: directorio de médicos y catálogos de los filtros y formularios. */
export const DOCTORS_API = {
  search: '/api/doctors',
  profile: (doctorId: number): string => `/api/doctors/${doctorId}/profile`,
} as const;

export const CATALOG_API = {
  specialties: '/api/specialties',
  provinces: '/api/locations/provinces',
  municipalities: (provinceId: number): string => `/api/locations/provinces/${provinceId}/municipalities`,
  insuranceProviders: '/api/insurance-providers',
} as const;

/** Encabezado que pide al backend guardar el refresh token en una cookie HttpOnly. */
export const SESSION_MODE_HEADER = 'X-SGCM-Session';
export const SESSION_MODE_COOKIE = 'cookie';

/** Administración del catálogo de especialidades (solo administrador, salvo el listado). */
export const SPECIALTIES_API = {
  base: CATALOG_API.specialties,
  byId: (id: number): string => `${CATALOG_API.specialties}/${id}`,
  activate: (id: number): string => `${CATALOG_API.specialties}/${id}/activate`,
  deactivate: (id: number): string => `${CATALOG_API.specialties}/${id}/deactivate`,
} as const;

/** Administración de proveedores de seguros (solo administrador, salvo el listado). */
export const INSURERS_API = {
  base: CATALOG_API.insuranceProviders,
  byId: (id: number): string => `${CATALOG_API.insuranceProviders}/${id}`,
} as const;

/** Alta de cuentas de médico por el administrador. */
export const DOCTOR_ACCOUNTS_API = {
  automatic: '/api/doctor-accounts/automatic',
  manual: '/api/doctor-accounts/manual',
} as const;

/** Citas, horarios y perfil del paciente autenticado. */
export const PATIENT_API = {
  profile: '/api/patients/me',
  appointments: '/api/patients/me/appointments',
  appointment: (id: number): string => `/api/patients/me/appointments/${id}`,
  reschedule: (id: number): string => `/api/patients/me/appointments/${id}/reschedule`,
  medicalHistory: '/api/patients/me/medical-history',
} as const;

export const APPOINTMENTS_API = {
  base: '/api/appointments',
  doctorAssignment: '/api/appointments/doctor-assignment',
  cancel: (id: number): string => `/api/appointments/${id}/cancel`,
} as const;

export const SLOTS_API = {
  byDoctor: (doctorId: number): string => `/api/doctors/${doctorId}/available-slots`,
  bySpecialty: '/api/doctors/available-slots',
} as const;

export const CHANGE_PASSWORD_API = '/api/auth/change-password';


/** Agenda, acciones sobre citas, registro clínico y recordatorios del médico autenticado. */
export const DOCTOR_API = {
  profile: '/api/doctors/me/profile',
  appointments: '/api/doctors/me/appointments',
  calendar: '/api/doctors/me/appointments/calendar',
  appointment: (id: number): string => `/api/doctors/me/appointments/${id}`,
  action: (id: number, action: 'confirm' | 'reject' | 'cancel' | 'reschedule' | 'extend' | 'complete'): string =>
    `/api/doctors/me/appointments/${id}/${action}`,
  medicalRecord: (id: number): string => `/api/doctors/me/appointments/${id}/medical-record`,
  reminderPreview: (id: number): string => `/api/doctors/me/appointments/${id}/reminders/preview`,
  reminders: (id: number): string => `/api/doctors/me/appointments/${id}/reminders`,
  reminderTemplates: '/api/doctors/me/reminder-templates',
  reminderTemplate: (id: number): string => `/api/doctors/me/reminder-templates/${id}`,
  reminderTemplateDeactivate: (id: number): string => `/api/doctors/me/reminder-templates/${id}/deactivate`,
  reminderPlaceholders: '/api/doctors/me/reminder-templates/placeholders',
  availabilitySeries: '/api/doctors/me/availability-series',
  availabilitySeriesById: (id: number): string => `/api/doctors/me/availability-series/${id}`,
  availabilityBlocks: '/api/doctors/me/availability-blocks',
  availabilityBlock: (id: number): string => `/api/doctors/me/availability-blocks/${id}`,
  availabilityBlockAffected: (id: number): string => `/api/doctors/me/availability-blocks/${id}/affected-appointments`,
  availabilityBlockClose: (id: number): string => `/api/doctors/me/availability-blocks/${id}/close`,
  appointmentReports: '/api/doctors/me/appointment-reports',
  appointmentReportsExport: '/api/doctors/me/appointment-reports/export',
  specialties: '/api/doctors/me/specialties',
  specialty: (specialtyId: number): string => `/api/doctors/me/specialties/${specialtyId}`,
  availableSlots: '/api/doctors/me/available-slots',
  patientMedicalHistory: (patientId: number): string => `/api/doctors/me/patients/${patientId}/medical-history`,
} as const;

/** Reglas de la agenda tomadas de la configuración del servidor (público). */
export const SCHEDULING_API = {
  rules: '/api/scheduling/rules',
} as const;
