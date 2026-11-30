/** Una versión anterior del registro de una consulta. */
export interface HistoryVersion {
  /** Fecha y hora en que se registró, ya formateadas. */
  readonly when: string;
  readonly diagnosis: string;
  readonly treatment: string;
  readonly notes: string;
}

/** Una consulta en la línea de tiempo del historial médico. */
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
    /** De la más reciente a la más antigua; solo las ve el médico que atendió la cita. */
    readonly previousVersions: readonly HistoryVersion[];
  } | null;
}
