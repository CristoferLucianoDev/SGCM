import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, output, signal, untracked, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { dayInstant, formatLongDate } from '../../../core/time/business-time';
import { blockDurationNote } from '../../../core/scheduling/rules-notes';
import { SchedulingRulesService } from '../../../core/scheduling/scheduling-rules.service';
import { ToastService } from '../../../core/ui/toast.service';
import { formatClock } from '../../../shared/format/format';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { HOUR_OPTIONS, apiTimeToHour } from '../../../shared/forms/hour-options';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { backendRequired, fieldError } from '../../acceso/auth-form';
import { AVAILABILITY_RULES, SERIES_FIELDS } from './availability-errors';
import {
  appointmentsCount, capitalizedWeekday, formatDays, formatValidity, WEEKDAYS,
} from './availability-format';
import { AvailabilityApiService } from './availability-api.service';
import { AvailabilitySeries, SeriesInput } from './availability.models';

type SeriesField = 'daysOfWeek' | 'startHour' | 'endHour' | 'startDate' | 'endDate' | 'reason';
const SERVER_ERROR_FROM = 500;
const REASON_MAX = 500;

function daysRequired(control: AbstractControl): ValidationErrors | null {
  return (control.value as readonly number[]).length === 0 ? { backend: AVAILABILITY_RULES.daysRequired } : null;
}

/** La hora de fin debe ser posterior a la de inicio: la misma regla de forma que aplica el backend. */
function endAfterStart(control: AbstractControl): ValidationErrors | null {
  const start = control.parent?.get('startHour')?.value as string | undefined;
  const end = control.value as string;
  return start !== undefined && start !== '' && end !== '' && Number(end) <= Number(start)
    ? { backend: AVAILABILITY_RULES.endAfterStart }
    : null;
}

/** La fecha hasta, si se escribe, no puede ser anterior a la fecha desde. */
function endDateNotBeforeStart(control: AbstractControl): ValidationErrors | null {
  const start = control.parent?.get('startDate')?.value as string | undefined;
  const end = control.value as string;
  return start !== undefined && start !== '' && end !== '' && end < start
    ? { backend: AVAILABILITY_RULES.endDateBeforeStart }
    : null;
}

/** Horarios semanales recurrentes del médico: lista, alta y edición. */
@Component({
  selector: 'app-series-panel',
  imports: [ReactiveFormsModule, LoadingButton, SkeletonTable],
  templateUrl: './series-panel.html',
  styleUrl: './availability.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeriesPanel {
  private readonly api = inject(AvailabilityApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);
  private readonly schedulingRules = inject(SchedulingRulesService);
  /** Nota con la duración mínima de un bloque, con el valor de la API; sin respuesta de la API no se muestra. */
  protected readonly durationNote = computed(() => {
    const rules = this.schedulingRules.rules();
    return rules === null ? null : blockDurationNote(rules);
  });
  private readonly heading = viewChild<ElementRef<HTMLElement>>('formHeading');

  /** Se emite cuando un horario cambió, porque la API regenera los bloques. */
  readonly seriesChanged = output<void>();

  protected readonly weekdays = WEEKDAYS;
  protected readonly hours = HOUR_OPTIONS;
  protected readonly reasonMax = REASON_MAX;
  protected readonly formatDays = formatDays;
  protected readonly formatHour = formatClock;
  protected readonly formatValidity = formatValidity;

  protected readonly resource = rxResource({ stream: () => this.api.listSeries() });
  private readonly kept = keepLastValue(this.resource, (error) =>
    this.toasts.show('error', 'No pudimos actualizar tus horarios', this.apiErrors.from(error).message),
  );
  protected readonly list = this.kept.data;
  protected readonly initialLoading = this.kept.initialLoading;
  /** Un fallo de conexión pide reintentar; cualquier otro error se muestra tal cual. */
  protected readonly problem = computed(() => {
    const error = this.kept.blockingError();
    if (error === undefined) {
      return null;
    }
    const apiError = this.apiErrors.from(error);
    return { message: apiError.message, retry: apiError.status === 0 || apiError.status >= SERVER_ERROR_FROM };
  });

  /** `'new'` al crear, la serie al editarla y `null` con el formulario cerrado. */
  protected readonly editing = signal<AvailabilitySeries | 'new' | null>(null);
  protected readonly isEditing = computed(() => {
    const current = this.editing();
    return current !== null && current !== 'new';
  });
  protected readonly form = new FormGroup({
    daysOfWeek: new FormControl<number[]>([], { nonNullable: true, validators: [daysRequired] }),
    startHour: new FormControl('', { nonNullable: true, validators: [backendRequired(AVAILABILITY_RULES.startHourRequired)] }),
    endHour: new FormControl('', {
      nonNullable: true,
      validators: [backendRequired(AVAILABILITY_RULES.endHourRequired), endAfterStart],
    }),
    startDate: new FormControl('', { nonNullable: true, validators: [backendRequired(AVAILABILITY_RULES.startDateRequired)] }),
    endDate: new FormControl('', { nonNullable: true, validators: [endDateNotBeforeStart] }),
    reason: new FormControl('', { nonNullable: true }),
  });
  protected readonly saving = signal(false);
  private readonly errors = new ServerErrors(SERIES_FIELDS);
  protected readonly topError = this.errors.topError;

  constructor() {
    this.schedulingRules.ensureLoaded();
    this.form.controls.startHour.valueChanges.subscribe(() => this.form.controls.endHour.updateValueAndValidity());
    this.form.controls.startDate.valueChanges.subscribe(() => this.form.controls.endDate.updateValueAndValidity());
    for (const [name, control] of Object.entries<AbstractControl>(this.form.controls)) {
      control.valueChanges.subscribe(() => this.errors.clearField(name));
    }
    // El formulario se abre vacío (o con los datos reales de la serie) y se lleva el foco a su título.
    effect(() => {
      const target = this.editing();
      if (target !== null) {
        untracked(() => setTimeout(() => this.heading()?.nativeElement.focus()));
      }
    });
  }

  protected err(name: SeriesField): string | null {
    return this.errors.forField(name) ?? fieldError(this.form.controls[name]);
  }

  protected dayName(iso: number): string {
    return capitalizedWeekday(iso);
  }

  protected isDaySelected(iso: number): boolean {
    return this.form.controls.daysOfWeek.value.includes(iso);
  }

  protected toggleDay(iso: number): void {
    const control = this.form.controls.daysOfWeek;
    const next = this.isDaySelected(iso) ? control.value.filter((day) => day !== iso) : [...control.value, iso].sort((a, b) => a - b);
    control.setValue(next);
    control.markAsTouched();
  }

  protected openNew(): void {
    this.errors.clear();
    this.form.reset();
    this.form.controls.startDate.enable();
    this.editing.set('new');
  }

  protected openEdit(series: AvailabilitySeries): void {
    this.errors.clear();
    this.form.reset({
      daysOfWeek: [...series.daysOfWeek],
      startHour: String(apiTimeToHour(series.startTime) ?? ''),
      endHour: String(apiTimeToHour(series.endTime) ?? ''),
      startDate: series.startDate,
      endDate: series.endDate ?? '',
      reason: '',
    });
    // La API no recibe la fecha desde al editar: aplica desde la primera fecha que permite la regla de semanas.
    this.form.controls.startDate.disable();
    this.editing.set(series);
  }

  protected cancel(): void {
    if (!this.saving()) {
      this.editing.set(null);
    }
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.errors.clear();
    const target = this.editing();
    if (target === null) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const input = this.toInput();
    try {
      const outcome = target === 'new'
        ? await runGuarded(this.saving, this.api.createSeries(input))
        : await runGuarded(this.saving, this.api.updateSeries(target.id, input, this.form.controls.reason.value));
      if (outcome === BUSY) {
        return;
      }
      this.announce(target, outcome);
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }
    this.editing.set(null);
    this.resource.reload();
    this.seriesChanged.emit();
  }

  private toInput(): SeriesInput {
    const value = this.form.getRawValue();
    return {
      daysOfWeek: value.daysOfWeek,
      startHour: Number(value.startHour),
      endHour: Number(value.endHour),
      startDate: value.startDate,
      endDate: value.endDate === '' ? null : value.endDate,
    };
  }

  private announce(target: AvailabilitySeries | 'new', outcome: number | { effectiveFrom: string; cancelledAppointments: number }): void {
    if (target === 'new' || typeof outcome === 'number') {
      this.toasts.show('success', 'Horario creado', 'Ya generamos tus bloques de disponibilidad.');
      return;
    }
    const cancelled = outcome.cancelledAppointments > 0
      ? ` Cancelamos ${appointmentsCount(outcome.cancelledAppointments)} y avisamos a los pacientes.`
      : '';
    this.toasts.show(
      'success', 'Horario actualizado',
      `El cambio aplica desde el ${formatLongDate(dayInstant(outcome.effectiveFrom))}.${cancelled}`,
    );
  }
}
