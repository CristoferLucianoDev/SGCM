import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DOCTOR_API } from '../../../core/http/api-paths';
import { businessLocalToIso } from '../../../core/time/business-time';
import { hourToApiTime, hourToClock } from '../../../shared/forms/hour-options';
import {
  AffectedAppointments, AvailabilityBlock, AvailabilityBlocksResponse, AvailabilitySeries, AvailabilitySeriesList,
  BlockChangeResult, BlockInput, BlockRange, SeriesInput, UpdatedSeriesResult,
} from './availability.models';

/** Horarios semanales y bloques de disponibilidad del médico autenticado. */
@Injectable({ providedIn: 'root' })
export class AvailabilityApiService {
  private readonly http = inject(HttpClient);

  listSeries(): Observable<readonly AvailabilitySeries[]> {
    return this.http.get<AvailabilitySeriesList>(DOCTOR_API.availabilitySeries).pipe(map((response) => response.items));
  }

  /** @returns El id de la serie creada; la API genera sus bloques. */
  createSeries(input: SeriesInput): Observable<number> {
    return this.http
      .post<{ readonly id: number }>(DOCTOR_API.availabilitySeries, {
        daysOfWeek: input.daysOfWeek,
        startTime: hourToApiTime(input.startHour),
        endTime: hourToApiTime(input.endHour),
        startDate: input.startDate,
        endDate: input.endDate,
      })
      .pipe(map((response) => response.id));
  }

  /** La fecha desde no se envía: la API la fija con la regla de semanas. El motivo vacío viaja como `null`. */
  updateSeries(id: number, input: SeriesInput, reason: string): Observable<UpdatedSeriesResult> {
    return this.http.put<UpdatedSeriesResult>(DOCTOR_API.availabilitySeriesById(id), {
      daysOfWeek: input.daysOfWeek,
      startTime: hourToApiTime(input.startHour),
      endTime: hourToApiTime(input.endHour),
      endDate: input.endDate,
      reason: blankToNull(reason),
    });
  }

  /** Bloques entre dos fechas locales `yyyy-MM-dd`, ambas incluidas (la API admite hasta 31 días). */
  listBlocks(from: string, to: string): Observable<readonly AvailabilityBlock[]> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http
      .get<AvailabilityBlocksResponse>(DOCTOR_API.availabilityBlocks, { params })
      .pipe(map((response) => response.items));
  }

  createBlock(input: BlockInput): Observable<number> {
    return this.http
      .post<{ readonly id: number }>(DOCTOR_API.availabilityBlocks, {
        date: input.date,
        startTime: hourToApiTime(input.startHour),
        endTime: hourToApiTime(input.endHour),
      })
      .pipe(map((response) => response.id));
  }

  /** Citas que se cancelarían al cerrar (sin horario) o al reprogramar (con el horario nuevo). */
  affected(blockId: number, range: BlockRange | null): Observable<AffectedAppointments> {
    let params = new HttpParams();
    if (range !== null) {
      params = params.set('startsAt', range.startsAt).set('endsAt', range.endsAt);
    }
    return this.http.get<AffectedAppointments>(DOCTOR_API.availabilityBlockAffected(blockId), { params });
  }

  reschedule(blockId: number, input: BlockInput, reason: string): Observable<BlockChangeResult> {
    return this.http.put<BlockChangeResult>(DOCTOR_API.availabilityBlock(blockId), {
      date: input.date,
      startTime: hourToApiTime(input.startHour),
      endTime: hourToApiTime(input.endHour),
      reason: blankToNull(reason),
    });
  }

  close(blockId: number, reason: string): Observable<BlockChangeResult> {
    return this.http.post<BlockChangeResult>(DOCTOR_API.availabilityBlockClose(blockId), { reason: blankToNull(reason) });
  }
}

/**
 * Instantes del horario nuevo de un bloque, en la zona del negocio.
 *
 * @returns El rango, o `null` si la fecha o las horas no forman un instante válido.
 */
export function blockRangeOf(input: BlockInput): BlockRange | null {
  const startsAt = businessLocalToIso(input.date, hourToClock(input.startHour));
  const endsAt = businessLocalToIso(input.date, hourToClock(input.endHour));
  return startsAt === null || endsAt === null ? null : { startsAt, endsAt };
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}
