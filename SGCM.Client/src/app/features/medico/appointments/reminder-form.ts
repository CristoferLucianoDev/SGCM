import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { businessLocalToIso, formatLongDate, formatTime } from '../../../core/time/business-time';
import { ToastService } from '../../../core/ui/toast.service';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { FieldPatterns } from '../../../shared/forms/place-error';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { DoctorAppointmentsApiService } from '../doctor-appointments-api.service';

type ReminderField = 'message' | 'when';

/** Códigos de la API que corresponden a cada campo del recordatorio; el resto se muestra arriba. */
const REMINDER_FIELDS: FieldPatterns = [
  [/^Reminder\.Message(Required|TooLong)$/, 'message'],
  [/^Reminder\.(ScheduledAtRequired|ScheduledInPast)$/, 'when'],
];

/**
 * Programa un recordatorio manual para el paciente: se elige una plantilla (su vista previa llega con los datos de la
 * cita ya reemplazados) o se escribe un mensaje libre, se edita el texto y se fija cuándo se envía.
 */
@Component({
  selector: 'app-reminder-form',
  imports: [ReactiveFormsModule, LoadingButton],
  templateUrl: './reminder-form.html',
  styleUrl: './panel-forms.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReminderForm {
  private readonly api = inject(DoctorAppointmentsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);

  readonly appointmentId = input.required<number>();
  /** Se programó el recordatorio. */
  readonly scheduled = output<void>();
  readonly cancelled = output<void>();

  protected readonly form = new FormGroup({
    templateId: new FormControl('', { nonNullable: true }),
    message: new FormControl('', { nonNullable: true }),
    date: new FormControl('', { nonNullable: true }),
    time: new FormControl('', { nonNullable: true }),
  });
  protected readonly saving = signal(false);
  private readonly errors = new ServerErrors(REMINDER_FIELDS);
  protected readonly topError = this.errors.topError;

  protected readonly templates = rxResource({ stream: () => this.api.reminderTemplates() });
  protected readonly templateOptions = computed(() =>
    this.templates.hasValue() ? this.templates.value().items.filter((item) => item.isActive) : [],
  );
  protected readonly templatesError = computed(() => {
    const error = this.templates.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });

  private readonly chosenTemplate = signal<number | null>(null);
  protected readonly preview = rxResource({
    params: () => {
      const templateId = this.chosenTemplate();
      return templateId === null ? undefined : { appointmentId: this.appointmentId(), templateId };
    },
    stream: ({ params }) => this.api.reminderPreview(params.appointmentId, params.templateId),
  });
  protected readonly previewError = computed(() => {
    const error = this.preview.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  protected readonly subject = computed(() => (this.preview.hasValue() ? this.preview.value().subject : null));
  /** Texto de ejemplo de la fecha elegida, para que el médico confirme a qué hora se enviará. */
  protected readonly whenText = signal<string | null>(null);

  constructor() {
    // El texto de la plantilla reemplaza el mensaje cuando llega la vista previa; después el médico lo edita.
    effect(() => {
      if (this.preview.hasValue()) {
        const message = this.preview.value().message;
        untracked(() => this.form.controls.message.setValue(message));
      }
    });
    this.form.controls.templateId.valueChanges.subscribe((value) => this.chosenTemplate.set(value === '' ? null : Number(value)));
    for (const name of ['message', 'date', 'time'] as const) {
      this.form.controls[name].valueChanges.subscribe(() => {
        this.errors.clearField(name === 'message' ? 'message' : 'when');
        this.updateWhenText();
      });
    }
  }

  protected err(name: ReminderField): string | null {
    return this.errors.forField(name);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.errors.clear();
    const value = this.form.getRawValue();
    const scheduledAt = businessLocalToIso(value.date, value.time);
    const templateId = value.templateId === '' ? null : Number(value.templateId);
    try {
      if ((await runGuarded(this.saving, this.api.scheduleReminder(this.appointmentId(), value.message, scheduledAt, templateId))) === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }
    this.toasts.show('success', 'Recordatorio programado', 'Se enviará al paciente en la fecha elegida.');
    this.scheduled.emit();
  }

  private updateWhenText(): void {
    const { date, time } = this.form.getRawValue();
    const iso = businessLocalToIso(date, time);
    this.whenText.set(iso === null ? null : `${formatLongDate(iso)}, ${formatTime(iso)}`);
  }
}
