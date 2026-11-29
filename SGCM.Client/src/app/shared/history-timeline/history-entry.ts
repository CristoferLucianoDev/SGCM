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
    readonly previousVersions: number;
  } | null;
}
