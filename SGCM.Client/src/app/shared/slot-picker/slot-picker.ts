import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, model } from '@angular/core';
import {
  addDays, businessDate, dayLabel, formatTime, mondayOf, monthLabel, weekRangeLabel,
} from '../../core/time/business-time';

/** Horario libre que muestra el selector; los instantes llegan en UTC y se muestran en la zona del negocio. */
export interface PickableSlot {
  readonly startsAt: string;
  readonly endsAt: string;
}

interface SlotDay {
  readonly key: string;
  readonly label: string;
  readonly month: string;
  readonly slots: readonly { readonly startsAt: string; readonly time: string; readonly until: string }[];
}

const DAYS_PER_WEEK = 7;

/**
 * Vista por semanas de los horarios libres, de lunes a domingo. Un día sin horarios no se muestra, así que
 * normalmente se ven de lunes a sábado. Qué horarios hay y su duración los decide la API; aquí solo se agrupan por día.
 */
@Component({
  selector: 'app-slot-picker',
  templateUrl: './slot-picker.html',
  styleUrl: './slot-picker.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlotPicker {
  readonly slots = input.required<readonly PickableSlot[]>();
  /** Inicio (UTC, tal como lo envía la API) del horario elegido, o `null`. */
  readonly selected = model<string | null>(null);
  readonly loading = input(false);

  /** Lunes de cada semana entre el primer y el último horario, para poder navegar semana a semana. */
  protected readonly weeks = computed(() => {
    const keys = this.slots().map((slot) => businessDate(slot.startsAt)).sort();
    if (keys.length === 0) {
      return [] as string[];
    }
    const last = mondayOf(keys[keys.length - 1]);
    const result: string[] = [];
    for (let monday = mondayOf(keys[0]); monday <= last; monday = addDays(monday, DAYS_PER_WEEK)) {
      result.push(monday);
    }
    return result;
  });
  /** Vuelve a la primera semana cuando cambian los horarios (otro médico o especialidad). */
  protected readonly weekIndex = linkedSignal({ source: this.slots, computation: () => 0 });
  protected readonly week = computed(() => {
    const monday = this.weeks()[this.weekIndex()];
    if (monday === undefined) {
      return null;
    }
    const days: SlotDay[] = [];
    for (let offset = 0; offset < DAYS_PER_WEEK; offset++) {
      const key = addDays(monday, offset);
      const daySlots = this.slots()
        .filter((slot) => businessDate(slot.startsAt) === key)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .map((slot) => ({ startsAt: slot.startsAt, time: formatTime(slot.startsAt), until: formatTime(slot.endsAt) }));
      if (daySlots.length > 0) {
        days.push({ key, label: dayLabel(key), month: monthLabel(key), slots: daySlots });
      }
    }
    return { range: weekRangeLabel(monday, addDays(monday, DAYS_PER_WEEK - 1)), days };
  });
  protected readonly hasPrev = computed(() => this.weekIndex() > 0);
  protected readonly hasNext = computed(() => this.weekIndex() < this.weeks().length - 1);

  protected move(delta: -1 | 1): void {
    this.weekIndex.update((index) => index + delta);
  }
}
