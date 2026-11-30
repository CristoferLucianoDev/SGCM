import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { UserRole } from '../../core/auth/session.models';
import { DOCTOR_API, PATIENT_API } from '../../core/http/api-paths';
import { initialsOf } from '../format/format';

/** Datos del usuario que muestra el menú lateral. */
export interface ShellUser {
  readonly initials: string;
  readonly name: string;
  readonly roleLabel: string;
}

/** Nombre de cada rol en la interfaz. */
export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  Patient: 'Paciente',
  Doctor: 'Médico',
  Administrator: 'Administrador',
};

/** Nombre que se muestra mientras llega el perfil, si falla o si el rol no tiene perfil (el administrador). */
const ADMINISTRATOR_NAME = 'Administración';

interface NamedProfile {
  readonly firstName: string;
  readonly lastName: string;
}

/**
 * Datos del usuario del menú. El access token no trae el nombre, así que sale del perfil del paciente o del médico.
 * El administrador no tiene perfil: se muestra solo su rol.
 */
@Injectable({ providedIn: 'root' })
export class ShellUserApiService {
  private readonly http = inject(HttpClient);

  /** Usuario del menú mientras llega el perfil, o si no se pudo leer: solo el rol. */
  roleOnly(role: UserRole): ShellUser {
    const name = role === 'Administrator' ? ADMINISTRATOR_NAME : ROLE_LABELS[role];
    return { initials: initialsOf(name), name, roleLabel: ROLE_LABELS[role] };
  }

  /** Lee el nombre del perfil del rol; un fallo no rompe el menú, que queda con solo el rol. */
  load(role: UserRole): Observable<ShellUser> {
    const url = role === 'Patient' ? PATIENT_API.profile : role === 'Doctor' ? DOCTOR_API.profile : null;
    if (url === null) {
      return of(this.roleOnly(role));
    }
    return this.http.get<NamedProfile>(url).pipe(
      map((profile) => {
        const name = `${profile.firstName} ${profile.lastName}`;
        return { initials: initialsOf(name), name, roleLabel: ROLE_LABELS[role] };
      }),
      catchError(() => of(this.roleOnly(role))),
    );
  }
}
