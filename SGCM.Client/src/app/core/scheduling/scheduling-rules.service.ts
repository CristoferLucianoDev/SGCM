import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SCHEDULING_API } from '../http/api-paths';

/** Reglas de la agenda (GET /api/scheduling/rules); salen de la configuración del servidor. */
export interface SchedulingRules {
  readonly appointmentDurationHours: number;
  readonly minimumBlockDurationHours: number;
  readonly minimumBookingLeadDays: number;
  readonly bookingHorizonDays: number;
  readonly patientCancellationDeadlineHours: number;
  readonly patientRescheduleDeadlineHours: number;
}

/**
 * Reglas de la agenda compartidas por todas las pantallas. Se piden a la API una sola vez por sesión del navegador y,
 * si la API no responde, las pantallas simplemente no muestran sus notas: se vuelve a intentar la próxima vez que
 * alguna las pida.
 */
@Injectable({ providedIn: 'root' })
export class SchedulingRulesService {
  private readonly http = inject(HttpClient);
  private readonly state = signal<SchedulingRules | null>(null);
  private request: Promise<void> | null = null;

  /** Las reglas, o `null` mientras no han llegado o si no se pudieron cargar. */
  readonly rules = this.state.asReadonly();

  /** Pide las reglas si todavía no se tienen y no hay una petición en curso; nunca lanza un error. */
  ensureLoaded(): void {
    if (this.state() !== null || this.request !== null) {
      return;
    }
    this.request = firstValueFrom(this.http.get<SchedulingRules>(SCHEDULING_API.rules))
      .then((rules) => this.state.set(rules))
      .catch(() => undefined)
      .finally(() => {
        this.request = null;
      });
  }
}
