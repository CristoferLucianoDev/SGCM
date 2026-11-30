import { DoctorListStatus } from '../medico.models';

/** Lo que se elige en el filtro de estado; `all` pide los tres estados que admite la lista. */
export type DoctorStatusFilter = DoctorListStatus | 'all';

const ALL_STATUSES: readonly DoctorListStatus[] = ['pending', 'confirmed', 'completed'];

/** Opciones del filtro de estado: `null` es la agenda, o sea las pendientes y las confirmadas. */
export const DOCTOR_STATUS_OPTIONS: readonly { readonly value: DoctorStatusFilter | null; readonly label: string }[] = [
  { value: null, label: 'Pendientes y confirmadas' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'confirmed', label: 'Confirmadas' },
  { value: 'completed', label: 'Completadas' },
  { value: 'all', label: 'Todas, con completadas' },
];

export const DOCTOR_ORDER_OPTIONS: readonly { readonly value: 'ascending' | 'descending'; readonly label: string }[] = [
  { value: 'ascending', label: 'Más próximas primero' },
  { value: 'descending', label: 'Más recientes primero' },
];

const FILTERS: Readonly<Record<DoctorStatusFilter, true>> = { pending: true, confirmed: true, completed: true, all: true };

export function isDoctorStatusFilter(value: string | null | undefined): value is DoctorStatusFilter {
  // hasOwn y no `in`: valores como "constructor" heredados del prototipo no son filtros.
  return typeof value === 'string' && Object.hasOwn(FILTERS, value);
}

/** Estados que se envían a la API para un filtro; sin filtro no se envía ninguno y la API devuelve la agenda. */
export function statusesOf(filter: DoctorStatusFilter | null): readonly DoctorListStatus[] {
  if (filter === null) {
    return [];
  }
  return filter === 'all' ? ALL_STATUSES : [filter];
}
