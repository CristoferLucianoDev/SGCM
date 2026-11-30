/** Horario semanal recurrente del médico (GET /api/doctors/me/availability-series). */
export interface AvailabilitySeries {
  readonly id: number;
  /** Días en ISO 8601: 1 = lunes ... 7 = domingo. */
  readonly daysOfWeek: readonly number[];
  /** Hora local `HH:mm:ss`. */
  readonly startTime: string;
  readonly endTime: string;
  /** Fechas `yyyy-MM-dd`; `endDate` es `null` si la serie no tiene fin. */
  readonly startDate: string;
  readonly endDate: string | null;
  readonly isActive: boolean;
}

export interface AvailabilitySeriesList {
  readonly items: readonly AvailabilitySeries[];
}

/** Lo que el médico elige para crear o cambiar una serie; las horas son siempre en punto (0 a 23). */
export interface SeriesInput {
  readonly daysOfWeek: readonly number[];
  readonly startHour: number;
  readonly endHour: number;
  readonly startDate: string;
  readonly endDate: string | null;
}

/** Resultado de PUT .../availability-series/{id}. */
export interface UpdatedSeriesResult {
  readonly effectiveFrom: string;
  readonly cancelledAppointments: number;
}

/** Un bloque del médico, abierto o cerrado (GET /api/doctors/me/availability-blocks). */
export interface AvailabilityBlock {
  readonly id: number;
  readonly seriesId: number | null;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly isAvailable: boolean;
  readonly isModified: boolean;
  /** La API decide si hoy todavía se puede reprogramar; si no, solo se puede cerrar. */
  readonly canReschedule: boolean;
}

export interface AvailabilityBlocksResponse {
  readonly items: readonly AvailabilityBlock[];
}

/** Horario de un bloque suelto o nuevo horario de uno existente: fecha local y horas en punto. */
export interface BlockInput {
  readonly date: string;
  readonly startHour: number;
  readonly endHour: number;
}

/** Instantes (ISO) de un horario nuevo, para consultar las citas que afectaría. */
export interface BlockRange {
  readonly startsAt: string;
  readonly endsAt: string;
}

/** Una cita activa que se cancelaría. */
export interface AffectedAppointment {
  readonly appointmentId: number;
  readonly patientName: string;
  readonly startsAt: string;
  readonly endsAt: string;
}

/** Aviso previo a cerrar o reprogramar un bloque (GET .../affected-appointments). */
export interface AffectedAppointments {
  readonly count: number;
  readonly isReasonRequired: boolean;
  readonly isShortNotice: boolean;
  readonly shortNoticeThresholdHours: number;
  readonly minimumShortNoticeWords: number;
  readonly appointments: readonly AffectedAppointment[];
}

/** Resultado de cerrar o reprogramar un bloque. */
export interface BlockChangeResult {
  readonly cancelledAppointments: number;
}
