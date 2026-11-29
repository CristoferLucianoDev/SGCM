import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import {
  ANY_DOCTOR_ID, APPOINTMENT_HOURS, BOOK_MUNICIPALITIES, BOOK_PROVINCES, BOOK_SPECIALTIES, DOCTOR_CHOICES,
  REASON_MAX_LENGTH, RECAP_MOCK, SLOT_WEEKS,
} from './schedule.mock';

type BookingStep = 1 | 2 | 3;

const STEP_LABELS: readonly { readonly step: BookingStep; readonly label: string }[] = [
  { step: 1, label: 'Especialidad y médico' },
  { step: 2, label: 'Horario' },
  { step: 3, label: 'Confirmar' },
];
const DEFAULT_REASON = 'Control de presión arterial. Desde hace dos semanas tengo mareos por las mañanas.';

/** Agendar una cita en tres pasos: especialidad y médico, horario y confirmación. */
@Component({
  selector: 'app-schedule',
  templateUrl: './schedule.html',
  styleUrl: './schedule.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SchedulePage {
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  protected readonly steps = STEP_LABELS;
  protected readonly specialties = BOOK_SPECIALTIES;
  protected readonly provinces = BOOK_PROVINCES;
  protected readonly municipalities = BOOK_MUNICIPALITIES;
  protected readonly doctors = DOCTOR_CHOICES;
  protected readonly anyDoctorId = ANY_DOCTOR_ID;
  protected readonly appointmentHours = APPOINTMENT_HOURS;
  protected readonly reasonMax = REASON_MAX_LENGTH;
  protected readonly recap = RECAP_MOCK;

  protected readonly step = signal<BookingStep>(1);
  protected readonly doctorId = signal(ANY_DOCTOR_ID);
  protected readonly weekIndex = signal(0);
  protected readonly selectedSlot = signal('Lun 7|9:00');
  protected readonly reason = signal(DEFAULT_REASON);
  /** Pasará a verdadero mientras se piden los horarios cuando se conecte a la API. */
  protected readonly loadingSlots = signal(false);

  protected readonly week = computed(() => SLOT_WEEKS[this.weekIndex()]);
  protected readonly daysWithSlots = computed(() => this.week().days.filter((day) => day.hours.length > 0));
  protected readonly hasPrevWeek = computed(() => this.weekIndex() > 0);
  protected readonly hasNextWeek = computed(() => this.weekIndex() < SLOT_WEEKS.length - 1);

  protected setStep(step: BookingStep): void {
    this.step.set(step);
  }

  protected moveWeek(delta: -1 | 1): void {
    const next = this.weekIndex() + delta;
    if (next >= 0 && next < SLOT_WEEKS.length) {
      this.weekIndex.set(next);
    }
  }

  protected endHour(hour: string): string {
    return `${parseInt(hour, 10) + APPOINTMENT_HOURS}:00`;
  }

  protected slotKey(dayLabel: string, hour: string): string {
    return `${dayLabel}|${hour}`;
  }

  protected onDoctorChange(id: string): void {
    this.doctorId.set(id);
  }

  protected onReasonInput(event: Event): void {
    this.reason.set((event.target as HTMLTextAreaElement).value);
  }

  protected async request(event: Event): Promise<void> {
    event.preventDefault();
    this.toasts.show('success', 'Cita solicitada', 'Te avisaremos por correo cuando el médico la confirme.');
    await this.router.navigateByUrl('/citas');
  }
}
