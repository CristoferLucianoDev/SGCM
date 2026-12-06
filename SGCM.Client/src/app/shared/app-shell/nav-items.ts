import { UserRole } from '../../core/auth/session.models';

export interface NavItem {
  readonly label: string;
  readonly path: string;
  /** Símbolo del sprite de iconos. */
  readonly icon: string;
}

/** Entradas del menú lateral por rol; las URLs son las mismas para todos y se resuelven por rol. */
export const NAV_BY_ROLE: Readonly<Record<UserRole, readonly NavItem[]>> = {
  Patient: [
    { label: 'Inicio', path: '/inicio', icon: 'i-home' },
    { label: 'Agendar cita', path: '/agendar', icon: 'i-plus' },
    { label: 'Mis citas', path: '/citas', icon: 'i-list' },
    { label: 'Historial médico', path: '/historial', icon: 'i-file' },
    { label: 'Mi perfil', path: '/perfil', icon: 'i-user' },
  ],
  Doctor: [
    { label: 'Agenda', path: '/inicio', icon: 'i-home' },
    { label: 'Citas', path: '/citas', icon: 'i-list' },
    { label: 'Disponibilidad', path: '/disponibilidad', icon: 'i-clock' },
    { label: 'Reportes', path: '/reportes', icon: 'i-report' },
    { label: 'Recordatorios', path: '/recordatorios', icon: 'i-bell' },
    { label: 'Mi perfil', path: '/perfil', icon: 'i-user' },
  ],
  Administrator: [
    { label: 'Especialidades', path: '/inicio', icon: 'i-tag' },
    { label: 'Médicos', path: '/medicos', icon: 'i-user' },
    { label: 'Seguros', path: '/seguros', icon: 'i-shield' },
  ],
};
