import {
  ChangeDetectionStrategy, Component, computed, effect, ElementRef, HostListener, inject, input, output, signal,
  untracked, viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { formatFee, initialsOf } from '../../../shared/format/format';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { SlotPicker } from '../../../shared/slot-picker/slot-picker';
import { StatusBadge } from '../../../shared/status/status-badge';
import {
  formatLongDate, formatShortDate, formatTime, formatTimeRange,
} from '../../../core/time/business-time';
import { toUiStatus } from '../appointment-status';
import { AppointmentsApiService } from '../appointments-api.service';

/** Acciones que el panel sabe ejecutar; las demás que devuelva la API no son del paciente y no se muestran. */
const CANCEL = 'cancel';
const RESCHEDULE = 'reschedule';

/**
 * Detalle de una cita del paciente en un panel lateral. Los botones salen de `allowedActions` que
 * devuelve la API, y si una acción falla se muestra el mensaje de la API.
 */
@Component({
  selector: 'app-appointment-panel',
  imports: [StatusBadge, SkeletonRows, SlotPicker, LoadingButton],
  templateUrl: './appointment-panel.html',
  // Mismo diseño del panel lateral del resto de la aplicación.
  styleUrl: '../../../shared/appointment-drawer/appointment-drawer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentPanel {
  private readonly api = inject(AppointmentsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);
  private readonly confirmService = inject(ConfirmService);
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  /** Cita a mostrar; `null` mantiene el panel cerrado. */
  readonly appointmentId = input<number | null>(null);
  readonly closed = output<void>();
  /** La cita se canceló o se reprogramó: la lista debe actualizarse. */
  readonly changed = output<void>();

  protected readonly detail = rxResource({
    params: () => this.appointmentId() ?? undefined,
    stream: ({ params }) => this.api.get(params),
  });
  protected readonly isOpen = computed(() => this.appointmentId() !== null);
  protected readonly errorMessage = computed(() => {
    const error = this.detail.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  protected readonly view = computed(() => {
    if (!this.detail.hasValue()) {
      return null;
    }
    const value = this.detail.value();
    const { appointment } = value;
    return {
      value,
      status: toUiStatus(appointment.status),
      title: `${appointment.specialtyName} con ${appointment.doctorName}`,
      date: formatLongDate(appointment.startsAt),
      time: formatTimeRange(appointment.startsAt, appointment.endsAt),
      initials: initialsOf(appointment.doctorName),
      fee: value.doctorProfile === null ? null : formatFee(value.doctorProfile.consultationFee),
      deadline:
        value.confirmationDeadline === null
          ? null
          : `${formatShortDate(value.confirmationDeadline)} a las ${formatTime(value.confirmationDeadline)}`,
      canCancel: value.allowedActions.includes(CANCEL),
      canReschedule: value.allowedActions.includes(RESCHEDULE),
    };
  });

  /** Modo del panel: el detalle o el selector de un horario nuevo. */
  protected readonly rescheduling = signal(false);
  protected readonly newSlot = signal<string | null>(null);
  protected readonly rescheduleBusy = signal(false);
  protected readonly rescheduleError = signal<string | null>(null);
  protected readonly slots = rxResource({
    params: () => (this.rescheduling() ? this.view()?.value.appointment.doctorId : undefined),
    stream: ({ params }) => this.api.slotsByDoctor(params),
  });
  protected readonly slotList = computed(() => (this.slots.hasValue() ? this.slots.value() : []));
  protected readonly slotsError = computed(() => {
    const error = this.slots.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });

  private lastFocus: HTMLElement | null = null;

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        untracked(() => {
          this.rescheduling.set(false);
          this.newSlot.set(null);
          this.rescheduleError.set(null);
          this.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          queueMicrotask(() => this.closeButton()?.nativeElement.focus());
        });
      }
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.isOpen()) {
      this.close();
    }
  }

  protected close(): void {
    this.closed.emit();
    this.lastFocus?.focus();
  }

  protected startReschedule(): void {
    this.newSlot.set(null);
    this.rescheduleError.set(null);
    this.rescheduling.set(true);
  }

  protected cancelReschedule(): void {
    this.rescheduling.set(false);
  }

  protected formatSlot(startsAt: string): string {
    return `${formatLongDate(startsAt)}, ${formatTime(startsAt)}`;
  }

  /** Reprograma con el horario elegido; el mensaje de la API se muestra tal cual si falla. */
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
    this.toasts.show('success', 'Cita reprogramada', 'Le avisamos al médico del nuevo horario.');
    this.rescheduling.set(false);
    this.detail.reload();
    this.changed.emit();
  }

  /** Cancela con el modal de confirmación; el motivo es opcional. */
  protected async cancel(): Promise<void> {
    const id = this.appointmentId();
    const view = this.view();
    if (id === null || view === null) {
      return;
    }

    const confirmed = await this.confirmService.confirm({
      icon: 'm-calendar-x',
      title: '¿Cancelar tu cita?',
      text: 'El horario quedará libre y le avisaremos al médico.',
      data: [['Cita', view.title], ['Fecha', view.date], ['Hora', view.time]],
      reason: { label: 'Motivo de la cancelación', hint: 'Opcional' },
      confirmLabel: 'Cancelar cita',
      cancelLabel: 'Volver',
      loadingLabel: 'Cancelando',
      action: async (reason) => {
        try {
          await firstValueFrom(this.api.cancel(id, reason));
        } catch (error: unknown) {
          // El modal muestra este mensaje y se queda abierto.
          throw new Error(this.apiErrors.from(error).message);
        }
      },
    });
    if (confirmed) {
      this.toasts.show('success', 'Cita cancelada', 'Le avisamos al médico.');
      this.detail.reload();
      this.changed.emit();
    }
  }
}
