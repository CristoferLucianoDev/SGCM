import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiError, ApiErrorService } from '../../../core/http/api-error.service';
import {
  addDays, businessDate, businessHourOf, dayInstant, dayLabel, formatLongDate, formatShortDate, formatTimeRange, mondayOf,
  monthLabel, todayInBusinessZone, weekRangeLabel,
} from '../../../core/time/business-time';
import { createMinuteClock } from '../../../core/time/minute-clock';
import { ConfirmActionError, ConfirmService } from '../../../core/ui/confirm.service';
import { blockDurationNote } from '../../../core/scheduling/rules-notes';
import { SchedulingRulesService } from '../../../core/scheduling/scheduling-rules.service';
import { ToastService } from '../../../core/ui/toast.service';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { HOUR_OPTIONS } from '../../../shared/forms/hour-options';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { backendRequired, fieldError } from '../../acceso/auth-form';
import { AvailabilityApiService, blockRangeOf } from './availability-api.service';
import { AVAILABILITY_RULES, BLOCK_FIELDS, REASON_CODES } from './availability-errors';
import { appointmentsCount } from './availability-format';
import { AffectedAppointments, AvailabilityBlock, BlockChangeResult, BlockInput } from './availability.models';
import { BlockChange, buildBlockConfirm } from './block-confirm';

type BlockField = 'date' | 'startHour' | 'endHour';

const DAYS_PER_WEEK = 7;
const SERVER_ERROR_FROM = 500;
/** Pantallas tan angostas como las del cambio de tablas a tarjetas muestran un solo día. */
const NARROW_QUERY = '(max-width: 600px)';

/** Formulario abierto: un bloque suelto nuevo o el horario nuevo de un bloque que ya existe. */
type BlockForm = { readonly kind: 'create' } | { readonly kind: 'move'; readonly block: AvailabilityBlock };

/** Una fila de la vista: un día con uno de sus bloques, o un día sin bloques. */
interface BlockRow {
  readonly key: string;
  readonly label: string;
  readonly today: boolean;
  readonly block: AvailabilityBlock | null;
}

/** Cómo terminó la confirmación de un cambio. */
type ChangeOutcome =
  | { readonly kind: 'done'; readonly result: BlockChangeResult }
  | { readonly kind: 'rejected'; readonly error: ApiError }
  | { readonly kind: 'cancelled' };

/** Errores que se corrigen sin salir del modal: el motivo, la conexión y los fallos del servidor. */
function staysInModal(error: ApiError): boolean {
  return (error.code !== null && REASON_CODES.test(error.code)) || error.status === 0 || error.status >= SERVER_ERROR_FROM;
}

/** El fin del bloque debe ser posterior a su inicio: la misma regla de forma que aplica el backend. */
function endAfterStart(control: AbstractControl): ValidationErrors | null {
  const start = control.parent?.get('startHour')?.value as string | undefined;
  const end = control.value as string;
  return start !== undefined && start !== '' && end !== '' && Number(end) <= Number(start)
    ? { backend: AVAILABILITY_RULES.blockEndAfterStart }
    : null;
}

/**
 * Bloques de disponibilidad del médico por semana (por día en celular): crear un bloque suelto, moverlo y cerrarlo.
 * Un día feriado o sin bloques se ve igual: sin disponibilidad.
 */
@Component({
  selector: 'app-blocks-panel',
  imports: [ReactiveFormsModule, LoadingButton, SkeletonTable],
  templateUrl: './blocks-panel.html',
  styleUrl: './availability.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlocksPanel {
  private readonly api = inject(AvailabilityApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);
  private readonly schedulingRules = inject(SchedulingRulesService);
  /** Nota con la duración mínima de un bloque, con el valor de la API; sin respuesta de la API no se muestra. */
  protected readonly durationNote = computed(() => {
    const rules = this.schedulingRules.rules();
    return rules === null ? null : blockDurationNote(rules);
  });
  private readonly confirmService = inject(ConfirmService);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('formHeading');

  protected readonly hours = HOUR_OPTIONS;
  protected readonly narrow = signal(false);
  /** Día que se está mirando; la semana visible es la que lo contiene. */
  protected readonly anchor = signal(todayInBusinessZone());
  private readonly now = createMinuteClock(inject(DestroyRef));
  protected readonly today = computed(() => todayInBusinessZone(new Date(this.now())));
  protected readonly monday = computed(() => mondayOf(this.anchor()));
  protected readonly weekKeys = computed(() => Array.from({ length: DAYS_PER_WEEK }, (_, offset) => addDays(this.monday(), offset)));
  protected readonly visibleKeys = computed(() => (this.narrow() ? [this.anchor()] : this.weekKeys()));
  protected readonly rangeLabel = computed(() =>
    this.narrow() ? formatLongDate(dayInstant(this.anchor())) : weekRangeLabel(this.monday(), addDays(this.monday(), DAYS_PER_WEEK - 1)),
  );

  protected readonly resource = rxResource({
    params: () => this.monday(),
    stream: ({ params }) => this.api.listBlocks(params, addDays(params, DAYS_PER_WEEK - 1)),
  });
  private readonly kept = keepLastValue(this.resource, (error) =>
    this.toasts.show('error', 'No pudimos actualizar tus bloques', this.apiErrors.from(error).message),
  );
  protected readonly initialLoading = this.kept.initialLoading;
  protected readonly problem = computed(() => {
    const error = this.kept.blockingError();
    if (error === undefined) {
      return null;
    }
    const apiError = this.apiErrors.from(error);
    return { message: apiError.message, retry: apiError.status === 0 || apiError.status >= SERVER_ERROR_FROM };
  });
  protected readonly loaded = computed(() => this.kept.data() !== undefined);
  /** Filas de los días visibles: cada bloque en su día y una fila "sin disponibilidad" por cada día sin bloques. */
  protected readonly rows = computed<readonly BlockRow[]>(() => {
    const blocks = this.kept.data() ?? [];
    return this.visibleKeys().flatMap((key): readonly BlockRow[] => {
      const base = { key, label: `${dayLabel(key)} ${monthLabel(key)}`, today: key === this.today() };
      const ofDay = blocks.filter((block) => businessDate(block.startsAt) === key);
      return ofDay.length === 0 ? [{ ...base, block: null }] : ofDay.map((block) => ({ ...base, block }));
    });
  });

  protected readonly formState = signal<BlockForm | null>(null);
  protected readonly form = new FormGroup({
    date: new FormControl('', { nonNullable: true, validators: [backendRequired(AVAILABILITY_RULES.dateRequired)] }),
    startHour: new FormControl('', { nonNullable: true, validators: [backendRequired(AVAILABILITY_RULES.startHourRequired)] }),
    endHour: new FormControl('', {
      nonNullable: true,
      validators: [backendRequired(AVAILABILITY_RULES.endHourRequired), endAfterStart],
    }),
  });
  protected readonly saving = signal(false);
  /** Bloque al que se le consulta el aviso de citas afectadas; bloquea sus botones mientras tanto. */
  protected readonly checkingId = signal<number | null>(null);
  private readonly errors = new ServerErrors(BLOCK_FIELDS);
  protected readonly topError = this.errors.topError;

  constructor() {
    this.schedulingRules.ensureLoaded();
    if (typeof window.matchMedia === 'function') {
      const query = window.matchMedia(NARROW_QUERY);
      this.narrow.set(query.matches);
      const listener = (event: MediaQueryListEvent): void => this.narrow.set(event.matches);
      query.addEventListener('change', listener);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
    }
    this.form.controls.startHour.valueChanges.subscribe(() => this.form.controls.endHour.updateValueAndValidity());
    for (const [name, control] of Object.entries<AbstractControl>(this.form.controls)) {
      control.valueChanges.subscribe(() => this.errors.clearField(name));
    }
    effect(() => {
      if (this.formState() !== null) {
        untracked(() => setTimeout(() => this.heading()?.nativeElement.focus()));
      }
    });
  }

  /** Vuelve a pedir los bloques de la semana visible, por ejemplo cuando cambió un horario semanal. */
  reload(): void {
    this.resource.reload();
  }

  protected err(name: BlockField): string | null {
    return this.errors.forField(name) ?? fieldError(this.form.controls[name]);
  }

  /** Mueve la vista una semana o un día, según lo que se esté viendo; 0 vuelve a hoy. */
  protected navigate(direction: -1 | 0 | 1): void {
    if (direction === 0) {
      this.anchor.set(this.today());
      return;
    }
    const step = this.narrow() ? 1 : DAYS_PER_WEEK;
    this.anchor.update((current) => addDays(current, direction * step));
  }

  protected timeOf(block: AvailabilityBlock): string {
    return formatTimeRange(block.startsAt, block.endsAt);
  }

  protected openCreate(): void {
    this.errors.clear();
    this.form.reset();
    this.formState.set({ kind: 'create' });
  }

  protected openMove(block: AvailabilityBlock): void {
    this.errors.clear();
    this.form.reset({
      date: businessDate(block.startsAt),
      startHour: String(businessHourOf(block.startsAt)),
      endHour: String(businessHourOf(block.endsAt)),
    });
    this.formState.set({ kind: 'move', block });
  }

  protected cancelForm(): void {
    if (!this.saving()) {
      this.formState.set(null);
    }
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.errors.clear();
    const state = this.formState();
    if (state === null) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const input = this.toInput();
    if (state.kind === 'create') {
      await this.create(input);
    } else {
      await this.move(state.block, input);
    }
  }

  /** Cierra un bloque: primero consulta qué citas cancelaría y después pide la confirmación. */
  protected async close(block: AvailabilityBlock): Promise<void> {
    if (this.checkingId() !== null) {
      return;
    }
    this.checkingId.set(block.id);
    let affected: AffectedAppointments;
    try {
      affected = await firstValueFrom(this.api.affected(block.id, null));
    } catch (error: unknown) {
      this.toasts.show('error', 'No pudimos revisar el bloque', this.apiErrors.from(error).message);
      return;
    } finally {
      this.checkingId.set(null);
    }

    const outcome = await this.confirmChange('close', block, affected, (reason) => firstValueFrom(this.api.close(block.id, reason)));
    if (outcome.kind === 'done') {
      this.toasts.show('success', 'Bloque cerrado', this.cancelledText(outcome.result, 'Ya no ofrece horarios.'));
      this.resource.reload();
    } else if (outcome.kind === 'rejected') {
      this.toasts.show('error', 'No pudimos cerrar el bloque', outcome.error.message);
      this.resource.reload();
    }
  }

  private async create(input: BlockInput): Promise<void> {
    try {
      if ((await runGuarded(this.saving, this.api.createBlock(input))) === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }
    this.toasts.show('success', 'Bloque creado', 'Ya aparece en tu disponibilidad.');
    this.formState.set(null);
    this.showDay(input.date);
  }

  private async move(block: AvailabilityBlock, input: BlockInput): Promise<void> {
    const range = blockRangeOf(input);
    if (range === null) {
      this.errors.show({ status: 400, code: null, message: AVAILABILITY_RULES.dateRequired });
      return;
    }

    let affected: AffectedAppointments | typeof BUSY;
    try {
      affected = await runGuarded(this.saving, this.api.affected(block.id, range));
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }
    if (affected === BUSY) {
      return;
    }

    const outcome = await this.confirmChange('move', block, affected, (reason) => firstValueFrom(this.api.reschedule(block.id, input, reason)));
    if (outcome.kind === 'done') {
      this.toasts.show('success', 'Bloque movido', this.cancelledText(outcome.result, 'El horario nuevo ya está disponible.'));
      this.formState.set(null);
      this.showDay(input.date);
    } else if (outcome.kind === 'rejected') {
      // El error no es del motivo: el modal se cerró y el formulario lo muestra en su campo o arriba.
      this.errors.show(outcome.error);
    }
  }

  /**
   * Abre la confirmación con las citas afectadas y ejecuta el cambio al confirmar. Un error del motivo, de conexión o
   * del servidor deja el modal abierto con su mensaje; cualquier otro error de la API cierra el modal para que la
   * pantalla lo muestre donde corresponde.
   */
  private async confirmChange(
    change: BlockChange,
    block: AvailabilityBlock,
    affected: AffectedAppointments,
    run: (reason: string) => Promise<BlockChangeResult>,
  ): Promise<ChangeOutcome> {
    // La acción corre dentro del modal: su resultado se recoge en un objeto para leerlo cuando el modal se cierra.
    const captured: { result: BlockChangeResult | null; rejection: ApiError | null } = { result: null, rejection: null };
    const label = `${formatShortDate(block.startsAt)}, ${this.timeOf(block)}`;
    const confirmed = await this.confirmService.confirm(
      buildBlockConfirm(change, label, affected, async (reason) => {
        try {
          captured.result = await run(reason);
        } catch (error: unknown) {
          const apiError = this.apiErrors.from(error);
          if (staysInModal(apiError)) {
            throw new ConfirmActionError(apiError.message, apiError.code);
          }
          captured.rejection = apiError;
        }
      }),
    );
    if (!confirmed) {
      return { kind: 'cancelled' };
    }
    if (captured.rejection !== null) {
      return { kind: 'rejected', error: captured.rejection };
    }
    return captured.result === null ? { kind: 'cancelled' } : { kind: 'done', result: captured.result };
  }

  private cancelledText(result: BlockChangeResult, fallback: string): string {
    return result.cancelledAppointments > 0
      ? `Cancelamos ${appointmentsCount(result.cancelledAppointments)} y avisamos a los pacientes.`
      : fallback;
  }

  /** Lleva la vista a la semana de un día y vuelve a pedir sus bloques. */
  private showDay(date: string): void {
    const sameWeek = mondayOf(date) === this.monday();
    this.anchor.set(date);
    if (sameWeek) {
      this.resource.reload();
    }
  }

  private toInput(): BlockInput {
    const value = this.form.getRawValue();
    return { date: value.date, startHour: Number(value.startHour), endHour: Number(value.endHour) };
  }
}
