import {
  ChangeDetectionStrategy, Component, computed, effect, ElementRef, HostListener, inject, input, output, signal,
  untracked, viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { formatLongDate, formatShortDate, formatTime, formatTimeRange } from '../../../core/time/business-time';
import { ConfirmActionError, ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { formatMinutes, initialsOf } from '../../../shared/format/format';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { FieldPatterns } from '../../../shared/forms/place-error';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { SlotPicker } from '../../../shared/slot-picker/slot-picker';
import { StatusBadge } from '../../../shared/status/status-badge';
import { toUiStatus } from '../../paciente/appointment-status';
import { DoctorAppointmentsApiService } from '../doctor-appointments-api.service';
import { DoctorAppointmentDetail } from '../medico.models';
import { MedicalRecordForm } from './medical-record-form';
import { ReminderForm } from './reminder-form';

/** Acciones de `allowedActions` que el panel sabe ejecutar; una desconocida simplemente no se ofrece. */
const ACTIONS = {
  confirm: 'confirm',
  reject: 'reject',
  cancel: 'cancel',
  reschedule: 'reschedule',
  extend: 'extend',
  complete: 'complete',
  recordMedicalHistory: 'recordMedicalHistory',
  scheduleReminder: 'scheduleReminder',
} as const;

/** Códigos de la API que corresponden al motivo de un rechazo o una cancelación. */
const REASON_CODES = /^Appointment\.(StatusReason|ShortNoticeReason)/;
const EXTEND_FIELDS: FieldPatterns = [[/^Appointment\.InvalidAdditionalHours$/, 'hours']];
const DEFAULT_EXTRA_HOURS = 1;

type PanelMode = 'detail' | 'reschedule' | 'extend' | 'record' | 'reminder';

/**
 * Detalle de una cita del médico en un panel lateral. Los botones salen de `allowedActions` que devuelve la API y los
 * mensajes de error son los de la API; el panel no decide qué se puede hacer.
 */
@Component({
  selector: 'app-doctor-appointment-panel',
  imports: [
    ReactiveFormsModule, RouterLink, StatusBadge, SkeletonRows, SlotPicker, LoadingButton, MedicalRecordForm, ReminderForm,
  ],
  templateUrl: './doctor-appointment-panel.html',
  // Mismo diseño del panel lateral del resto de la aplicación.
  styleUrl: '../../../shared/appointment-drawer/appointment-drawer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorAppointmentPanel {
  private readonly api = inject(DoctorAppointmentsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);
  private readonly confirmService = inject(ConfirmService);
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  /** Cita a mostrar; `null` mantiene el panel cerrado. */
  readonly appointmentId = input<number | null>(null);
  readonly closed = output<void>();
  /** La cita cambió (o se registró algo sobre ella): las listas y el calendario deben actualizarse. */
  readonly changed = output<void>();

  protected readonly actions = ACTIONS;
  protected readonly detail = rxResource({
    params: () => this.appointmentId() ?? undefined,
    stream: ({ params }) => this.api.get(params),
  });
  private readonly kept = keepLastValue(this.detail, (error) =>
    this.toasts.show('error', 'No pudimos actualizar la cita', this.apiErrors.from(error).message),
  );
  protected readonly loading = this.kept.initialLoading;
  protected readonly isOpen = computed(() => this.appointmentId() !== null);
  protected readonly errorMessage = computed(() => {
    const error = this.kept.blockingError();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  protected readonly view = computed(() => {
    const value = this.kept.data();
    return value === undefined ? null : this.toView(value);
  });

  protected readonly mode = signal<PanelMode>('detail');

  protected readonly newSlot = signal<string | null>(null);
  protected readonly rescheduleBusy = signal(false);
  protected readonly rescheduleError = signal<string | null>(null);
  protected readonly slots = rxResource({
    params: () => (this.mode() === 'reschedule' ? true : undefined),
    stream: () => this.api.availableSlots(),
  });
  protected readonly slotList = computed(() => (this.slots.hasValue() ? this.slots.value() : []));
  protected readonly slotsError = computed(() => {
    const error = this.slots.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });

  protected readonly hours = new FormControl(DEFAULT_EXTRA_HOURS, { nonNullable: true });
  protected readonly extendBusy = signal(false);
  private readonly extendErrors = new ServerErrors(EXTEND_FIELDS);
  protected readonly extendTopError = this.extendErrors.topError;

  private lastFocus: HTMLElement | null = null;

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        untracked(() => {
          this.mode.set('detail');
          this.newSlot.set(null);
          this.rescheduleError.set(null);
          this.extendErrors.clear();
          this.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          queueMicrotask(() => this.closeButton()?.nativeElement.focus());
        });
      }
    });
    this.hours.valueChanges.subscribe(() => this.extendErrors.clearField('hours'));
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    // Con un modal de confirmación abierto, Escape cierra solo el modal.
    if (this.isOpen() && this.confirmService.request() === null) {
      this.close();
    }
  }

  protected close(): void {
    this.closed.emit();
    this.lastFocus?.focus();
  }

  protected can(action: string): boolean {
    return this.view()?.allowed.has(action) ?? false;
  }

  protected backToDetail(): void {
    this.mode.set('detail');
  }

  /** Algo se guardó dentro de un formulario del panel: se vuelve al detalle con los datos al día. */
  protected afterSubform(): void {
    this.mode.set('detail');
    this.refresh();
  }

  protected startReschedule(): void {
    this.newSlot.set(null);
    this.rescheduleError.set(null);
    this.mode.set('reschedule');
  }

  protected startExtend(): void {
    this.hours.setValue(DEFAULT_EXTRA_HOURS);
    this.extendErrors.clear();
    this.mode.set('extend');
  }

  protected formatSlot(startsAt: string): string {
    return `${formatLongDate(startsAt)}, ${formatTime(startsAt)}`;
  }

  protected async confirmReschedule(): Promise<void> {
    const id = this.appointmentId();
    const startsAt = this.newSlot();
    if (id === null || startsAt === null) {
      return;
    }

    this.rescheduleError.set(null);
    try {
      if ((await runGuarded(this.rescheduleBusy, this.api.reschedule(id, startsAt))) === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.rescheduleError.set(this.apiErrors.from(error).message);
      return;
    }
    this.toasts.show('success', 'Cita reprogramada', 'El paciente verá el nuevo horario.');
    this.afterSubform();
  }

  protected async submitExtend(event: Event): Promise<void> {
    event.preventDefault();
    const id = this.appointmentId();
    if (id === null) {
      return;
    }

    this.extendErrors.clear();
    try {
      if ((await runGuarded(this.extendBusy, this.api.extend(id, Number(this.hours.value)))) === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.extendErrors.show(this.apiErrors.from(error));
      return;
    }
    this.toasts.show('success', 'Consulta extendida', 'La cita terminará más tarde.');
    this.afterSubform();
  }

  protected extendError(): string | null {
    return this.extendErrors.forField('hours');
  }

  /** Confirma la cita pendiente. */
  protected confirmAppointment(): Promise<void> {
    return this.confirmWithModal({
      icon: 'm-user-check',
      title: '¿Confirmar esta cita?',
      text: 'El paciente verá la cita como confirmada.',
      confirmLabel: 'Confirmar cita',
      loadingLabel: 'Confirmando',
      tone: 'primary',
      run: (id) => this.api.confirm(id),
      success: ['Cita confirmada', 'La cita quedó confirmada.'],
    });
  }

  protected completeAppointment(): Promise<void> {
    return this.confirmWithModal({
      icon: 'm-user-check',
      title: '¿Completar la consulta?',
      text: 'La cita pasará a completada y terminará ahora.',
      confirmLabel: 'Completar',
      loadingLabel: 'Completando',
      tone: 'primary',
      run: (id) => this.api.complete(id),
      success: ['Consulta completada', 'La cita quedó completada.'],
    });
  }

  protected rejectAppointment(): Promise<void> {
    return this.confirmWithModal({
      icon: 'm-calendar-x',
      title: '¿Rechazar esta solicitud?',
      text: 'El horario quedará libre y el paciente verá el motivo.',
      confirmLabel: 'Rechazar',
      loadingLabel: 'Rechazando',
      reason: { label: 'Motivo del rechazo', hint: 'El paciente lo verá.', errorCodes: REASON_CODES },
      run: (id, reason) => this.api.reject(id, reason),
      success: ['Cita rechazada', 'Se avisó al paciente.'],
    });
  }

  /** Cancela con motivo; si la API pide un motivo extendido (poco aviso), el campo lo explica desde el principio. */
  protected cancelAppointment(): Promise<void> {
    const extended = this.view()?.requiresExtendedReason ?? false;
    return this.confirmWithModal({
      icon: 'm-calendar-x',
      title: '¿Cancelar esta cita?',
      text: 'El horario quedará libre y el paciente verá el motivo.',
      confirmLabel: 'Cancelar cita',
      cancelLabel: 'Volver',
      loadingLabel: 'Cancelando',
      reason: {
        label: extended ? 'Motivo detallado de la cancelación' : 'Motivo de la cancelación',
        hint: extended
          ? 'Faltan pocas horas para la cita: explica el motivo con detalle. El paciente lo verá.'
          : 'El paciente lo verá.',
        errorCodes: REASON_CODES,
      },
      run: (id, reason) => this.api.cancel(id, reason),
      success: ['Cita cancelada', 'Se avisó al paciente.'],
    });
  }

  private async confirmWithModal(config: {
    readonly icon: 'm-calendar-x' | 'm-user-check';
    readonly title: string;
    readonly text: string;
    readonly confirmLabel: string;
    readonly cancelLabel?: string;
    readonly loadingLabel: string;
    readonly tone?: 'primary';
    readonly reason?: { readonly label: string; readonly hint: string; readonly errorCodes: RegExp };
    readonly run: (id: number, reason: string) => ReturnType<DoctorAppointmentsApiService['confirm']>;
    readonly success: readonly [title: string, message: string];
  }): Promise<void> {
    const id = this.appointmentId();
    const view = this.view();
    if (id === null || view === null) {
      return;
    }

    const confirmed = await this.confirmService.confirm({
      icon: config.icon,
      title: config.title,
      text: config.text,
      data: [['Paciente', view.title], ['Fecha', view.date], ['Hora', view.time]],
      reason: config.reason,
      confirmLabel: config.confirmLabel,
      cancelLabel: config.cancelLabel,
      loadingLabel: config.loadingLabel,
      tone: config.tone,
      action: async (reason) => {
        try {
          await firstValueFrom(config.run(id, reason));
        } catch (error: unknown) {
          // El modal muestra este mensaje (en el campo del motivo si su código lo pide) y se queda abierto.
          const apiError = this.apiErrors.from(error);
          throw new ConfirmActionError(apiError.message, apiError.code);
        }
      },
    });
    if (confirmed) {
      this.toasts.show('success', config.success[0], config.success[1]);
      this.refresh();
    }
  }

  private refresh(): void {
    this.detail.reload();
    this.changed.emit();
  }

  private toView(value: DoctorAppointmentDetail) {
    const remaining = value.minutesUntilConfirmationDeadline;
    return {
      value,
      status: toUiStatus(value.status),
      title: value.patientName,
      initials: initialsOf(value.patientName),
      date: formatLongDate(value.startsAt),
      time: formatTimeRange(value.startsAt, value.endsAt),
      allowed: new Set(value.allowedActions),
      requiresExtendedReason: value.requiresExtendedReason,
      deadline:
        value.confirmationDeadline === null
          ? null
          : {
              until: `${formatShortDate(value.confirmationDeadline)} a las ${formatTime(value.confirmationDeadline)}`,
              remaining: remaining === null ? null : formatMinutes(remaining),
            },
    };
  }
}
