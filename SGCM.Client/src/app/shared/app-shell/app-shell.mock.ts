import { UserRole } from '../../core/auth/session.models';

export interface ShellUser {
  readonly initials: string;
  readonly name: string;
  readonly roleLabel: string;
}

/**
 * Datos de ejemplo del usuario del menú. El access token no trae el nombre; se reemplazan por el
 * perfil real cuando las pantallas de perfil se conecten a la API.
 */
export const SHELL_USERS: Readonly<Record<UserRole, ShellUser>> = {
  Patient: { initials: 'MR', name: 'María Rodríguez', roleLabel: 'Paciente' },
  Doctor: { initials: 'LM', name: 'Dra. Laura Méndez', roleLabel: 'Médico' },
  Administrator: { initials: 'AD', name: 'Administración', roleLabel: 'Administrador' },
};
