export interface HistoryEntry {
  readonly when: string;
  readonly time: string;
  readonly doctor: string;
  readonly specialty: string;
  /** `null` cuando el médico no registró historial en esa consulta. */
  readonly record: {
    readonly diagnosis: string;
    readonly treatment: string;
    readonly notes: string;
    readonly previousVersions: number;
  } | null;
}

/** Historial médico de ejemplo; se reemplaza por la consulta al módulo Clinical. */
export const HISTORY_MOCK: readonly HistoryEntry[] = [
  {
    when: '12 nov 2026', time: '9:00 a 11:00', doctor: 'Dra. Laura Méndez', specialty: 'Cardiología',
    record: {
      diagnosis: 'Presión arterial elevada en dos tomas.',
      treatment: 'Registro de presión en casa durante dos semanas.',
      notes: 'Volver con el registro.',
      previousVersions: 1,
    },
  },
  {
    when: '15 oct 2026', time: '8:00 a 10:00', doctor: 'Dra. Carmen Polanco', specialty: 'Medicina interna',
    record: {
      diagnosis: 'Chequeo general sin hallazgos relevantes.', treatment: 'Ninguno.',
      notes: 'Repetir analítica en 6 meses.', previousVersions: 0,
    },
  },
  { when: '22 sept 2026', time: '15:00 a 17:00', doctor: 'Dr. Rafael Peña', specialty: 'Dermatología', record: null },
];
