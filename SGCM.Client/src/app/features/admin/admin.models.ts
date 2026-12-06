/** Parámetros comunes de los listados paginados del administrador. */
export interface ListQuery {
  readonly search: string;
  readonly pageNumber: number;
}

/** Página de un listado de la API. */
export interface PageOf<T> {
  readonly items: readonly T[];
  readonly pageNumber: number;
  readonly pageSize: number;
  readonly totalCount: number;
}

/** Especialidad con su estado, tal como la ve el administrador. */
export interface AdminSpecialty {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  readonly isActive: boolean;
}

/** Datos del formulario de especialidad. */
export interface SpecialtyForm {
  readonly name: string;
  readonly description: string;
}

/** Proveedor de seguros, tal como lo ve el administrador. */
export interface AdminInsurer {
  readonly id: number;
  readonly name: string;
  readonly contactPhone: string;
  readonly contactEmail: string;
  readonly address: string;
  readonly website: string | null;
  readonly isActive?: boolean;
}

/** Datos del formulario de proveedor. El sitio web vacío significa que no tiene. */
export interface InsurerForm {
  readonly name: string;
  readonly contactPhone: string;
  readonly contactEmail: string;
  readonly address: string;
  readonly website: string;
}

/** Id del recurso creado, en la respuesta 201 de los POST. */
export interface CreatedResponse {
  readonly id: number;
}

/** Cuenta de médico recién creada. La contraseña temporal solo llega en esta respuesta. */
export interface DoctorAccount {
  readonly userId: number;
  readonly email: string;
  readonly temporaryPassword: string;
}
