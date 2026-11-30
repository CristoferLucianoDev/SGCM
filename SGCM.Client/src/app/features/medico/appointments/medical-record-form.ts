import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ToastService } from '../../../core/ui/toast.service';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { FieldPatterns } from '../../../shared/forms/place-error';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { DoctorAppointmentsApiService } from '../doctor-appointments-api.service';
import { MedicalRecordVersion } from '../medico.models';

type RecordField = 'diagnosis' | 'treatment' | 'notes';

/** Códigos de la API que corresponden a cada campo del registro clínico; `MedicalRecord.Empty` va arriba. */
const RECORD_FIELDS: FieldPatterns = [
  [/^MedicalRecord\.DiagnosisTooLong$/, 'diagnosis'],
  [/^MedicalRecord\.TreatmentTooLong$/, 'treatment'],
  [/^MedicalRecord\.NotesTooLong$/, 'notes'],
];

/**
 * Formulario del registro clínico de una cita. Cada guardado crea una versión nueva: las anteriores se conservan, y
 * la versión vigente (si existe) se carga como punto de partida.
 */
@Component({
  selector: 'app-medical-record-form',
  imports: [ReactiveFormsModule, LoadingButton],
  templateUrl: './medical-record-form.html',
  styleUrl: './panel-forms.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MedicalRecordForm {
  private readonly api = inject(DoctorAppointmentsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);

  readonly appointmentId = input.required<number>();
  readonly patientId = input.required<number>();
  /** Se guardó una versión nueva. */
  readonly saved = output<void>();
  /** El médico vuelve al detalle sin guardar. */
  readonly cancelled = output<void>();

  protected readonly form = new FormGroup({
    diagnosis: new FormControl('', { nonNullable: true }),
    treatment: new FormControl('', { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true }),
  });
  protected readonly saving = signal(false);
  private readonly errors = new ServerErrors(RECORD_FIELDS);
  protected readonly topError = this.errors.topError;
  /** Versión vigente de la cita, si ya tiene registro; si no se puede leer, el formulario queda vacío. */
  protected readonly history = rxResource({
    params: () => this.patientId(),
    stream: ({ params }) => this.api.patientHistory(params),
  });
  protected readonly hasPrevious = signal(false);

  constructor() {
    effect(() => {
      if (!this.history.hasValue()) {
        return;
      }
      const entry = this.history.value().entries.find((item) => item.appointmentId === this.appointmentId());
      const current = entry?.currentVersion ?? null;
      untracked(() => {
        // Solo se rellena si el médico todavía no escribió nada.
        if (current !== null && this.form.pristine) {
          this.form.setValue({
            diagnosis: current.diagnosis ?? '',
            treatment: current.treatment ?? '',
            notes: current.notes ?? '',
          });
          this.form.markAsPristine();
        }
        this.hasPrevious.set(current !== null);
      });
    });
    for (const name of Object.keys(this.form.controls)) {
      this.form.get(name)?.valueChanges.subscribe(() => this.errors.clearField(name));
    }
  }

  protected err(name: RecordField): string | null {
    return this.errors.forField(name);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.errors.clear();
    let version: MedicalRecordVersion | typeof BUSY;
    try {
      version = await runGuarded(this.saving, this.api.saveMedicalRecord(this.appointmentId(), this.form.getRawValue()));
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }
    if (version === BUSY) {
      return;
    }
    this.toasts.show(
      'success',
      version.isCorrection ? 'Corrección registrada' : 'Registro guardado',
      'Se guardó una versión nueva; las anteriores se conservan.',
    );
    this.saved.emit();
  }
}
