import { UserRole } from './session.models';

/** Primer segmento de las URLs que existen para cada rol; las demás darían 404 con esa sesión. */
export const PATHS_BY_ROLE: Readonly<Record<UserRole, ReadonlySet<string>>> = {
  Patient: new Set(['inicio', 'agendar', 'citas', 'historial', 'perfil', 'cambiar-clave']),
  Doctor: new Set(['inicio', 'citas', 'historial', 'disponibilidad', 'reportes', 'recordatorios', 'perfil', 'cambiar-clave']),
  Administrator: new Set(['inicio', 'medicos', 'seguros']),
};
