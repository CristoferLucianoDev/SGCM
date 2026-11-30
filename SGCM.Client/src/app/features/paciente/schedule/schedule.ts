import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { bookingWindowNote } from '../../../core/scheduling/rules-notes';
import { SchedulingRulesService } from '../../../core/scheduling/scheduling-rules.service';
import { formatLongDate, formatTime } from '../../../core/time/business-time';
import { ToastService } from '../../../core/ui/toast.service';
import { CatalogApiService } from '../../../shared/catalogs/catalog-api.service';
import { listOf } from '../../../shared/catalogs/catalog.models';
import { formatFee, initialsOf, parseId } from '../../../shared/format/format';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { FieldPatterns } from '../../../shared/forms/place-error';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { Pagination } from '../../../shared/pagination/pagination';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { SlotPicker } from '../../../shared/slot-picker/slot-picker';
import { DoctorProfile } from '../../publico/doctor.models';
import { DoctorsApiService, DOCTORS_PAGE_SIZE } from '../../publico/doctors-api.service';
import { AppointmentsApiService } from '../appointments-api.service';
import { AppointmentRequestBody, RequestedAppointment } from '../paciente.models';

type BookingStep = 1 | 2 | 3;

const STEP_LABELS: readonly { readonly step: BookingStep; readonly label: string }[] = [
  { step: 1, label: 'Especialidad y médico' },
  { step: 2, label: 'Horario' },
  { step: 3, label: 'Confirmar' },
];
/** Largo máximo del motivo de consulta (`ReasonForVisit` del backend). */
const REASON_MAX_LENGTH = 500;
const MS_PER_HOUR = 3_600_000;
/** Errores de POST /api/appointments que pertenecen al motivo de consulta. */
const REQUEST_FIELDS: FieldPatterns = [[/Reason/, 'reason']];

/** Agendar una cita en tres pasos: especialidad y médico, horario y confirmación. */
@Component({
  selector: 'app-schedule',
  imports: [ReactiveFormsModule, SkeletonRows, Pagination, SlotPicker, LoadingButton],
  templateUrl: './schedule.html',
  styleUrl: './schedule.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SchedulePage {
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly catalogs = inject(CatalogApiService);
  private readonly doctorsApi = inject(DoctorsApiService);
  private readonly appointments = inject(AppointmentsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly schedulingRules = inject(SchedulingRulesService);

  /** Nota con la anticipación mínima y el horizonte para agendar, con los valores de la API; sin respuesta no se muestra. */
  protected readonly bookingNote = computed(() => {
    const rules = this.schedulingRules.rules();
    return rules === null ? null : bookingWindowNote(rules);
  });
  /** Se verifica al llegar los resultados de un cambio de filtros si el médico elegido sigue en la lista. */
  private verifySelection = false;

  /** `?medico=ID` del buscador público: preselecciona al médico y carga su especialidad. */
  readonly medico = input<string | undefined>();

  protected readonly steps = STEP_LABELS;
  protected readonly reasonMax = REASON_MAX_LENGTH;
  protected readonly doctorPageSize = DOCTORS_PAGE_SIZE;
  protected readonly formatFee = formatFee;
  protected readonly initialsOf = initialsOf;

  protected readonly step = signal<BookingStep>(1);
  private readonly maxStep = signal<BookingStep>(1);

  // Paso 1: lo que el paciente eligió.
  protected readonly specialtyId = signal<number | null>(null);
  protected readonly provinceId = signal<number | null>(null);
  protected readonly municipalityId = signal<number | null>(null);
  /** Médico elegido; `null` es "cualquier médico disponible". */
  protected readonly doctorId = signal<number | null>(null);
  protected readonly doctorPage = signal(1);
  protected readonly selectedSlot = signal<string | null>(null);

  protected readonly specialties = rxResource({ stream: () => this.catalogs.listSpecialties() });
  protected readonly provinces = rxResource({ stream: () => this.catalogs.listProvinces() });
  protected readonly municipalities = rxResource({
    params: () => this.provinceId() ?? undefined,
    stream: ({ params }) => this.catalogs.listMunicipalities(params),
  });
  protected readonly specialtyOptions = computed(() => listOf(this.specialties));
  protected readonly provinceOptions = computed(() => listOf(this.provinces));
  protected readonly municipalityOptions = computed(() => listOf(this.municipalities));

  protected readonly doctors = rxResource({
    params: () => {
      const specialtyId = this.specialtyId();
      return specialtyId === null
        ? undefined
        : {
            search: '', specialtyId, provinceId: this.provinceId(), municipalityId: this.municipalityId(),
            pageNumber: this.doctorPage(),
          };
    },
    stream: ({ params }) => this.doctorsApi.search(params),
  });
  /** Médico que llegó por `?medico=`; se muestra aunque no esté en la página de resultados. */
  protected readonly preselected = rxResource({
    params: () => parseId(this.medico()) ?? undefined,
    stream: ({ params }) => this.doctorsApi.getProfile(params),
  });
  protected readonly doctorList = computed(() => {
    const page = this.doctors.hasValue() ? this.doctors.value() : undefined;
    const items = page?.items ?? [];
    const pre = this.preselected.hasValue() ? this.preselected.value() : undefined;
    if (pre && this.matchesFilters(pre) && !items.some((item) => item.id === pre.id)) {
      return [{ id: pre.id, fullName: pre.fullName, specialties: pre.specialties, province: pre.province, municipality: pre.municipality, consultationFee: pre.consultationFee }, ...items];
    }
    return items;
  });
  protected readonly chosenDoctor = computed(() => this.doctorList().find((item) => item.id === this.doctorId()) ?? null);
  protected readonly doctorsError = computed(() => {
    const error = this.doctors.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });

  // Paso 2: horarios del médico elegido o, sin médico, de la especialidad.
  protected readonly slots = rxResource({
    params: () => {
      const specialtyId = this.specialtyId();
      return this.step() >= 2 && specialtyId !== null
        ? { doctorId: this.doctorId(), specialtyId, provinceId: this.provinceId(), municipalityId: this.municipalityId() }
        : undefined;
    },
    stream: ({ params }) =>
      params.doctorId === null
        ? this.appointments.slotsBySpecialty(params.specialtyId, params.provinceId, params.municipalityId)
        : this.appointments.slotsByDoctor(params.doctorId),
  });
  protected readonly slotList = computed(() => (this.slots.hasValue() ? this.slots.value() : []));
  protected readonly slotsError = computed(() => {
    const error = this.slots.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  /** Duración que indica la API en los horarios, para no fijarla en el front. */
  protected readonly durationHours = computed(() => {
    const first = this.slotList()[0];
    return first === undefined ? null : (new Date(first.endsAt).getTime() - new Date(first.startsAt).getTime()) / MS_PER_HOUR;
  });

  // Paso 3: médico asignado (sin médico elegido) y envío.
  protected readonly assignment = rxResource({
    params: () => {
      const specialtyId = this.specialtyId();
      const startsAt = this.selectedSlot();
      return this.step() === 3 && this.doctorId() === null && specialtyId !== null && startsAt !== null
        ? { specialtyId, startsAt, provinceId: this.provinceId(), municipalityId: this.municipalityId() }
        : undefined;
    },
    stream: ({ params }) => this.appointments.assignDoctor(params),
  });
  protected readonly assignmentError = computed(() => {
    const error = this.assignment.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  protected readonly reason = new FormControl('', { nonNullable: true });
  protected readonly saving = signal(false);
  private readonly errors = new ServerErrors(REQUEST_FIELDS);
  protected readonly topError = this.errors.topError;
  protected readonly reasonError = computed(() => this.errors.forField('reason'));

  protected readonly recap = computed(() => {
    const startsAt = this.selectedSlot();
    const specialty = this.specialtyOptions().find((item) => item.id === this.specialtyId());
    if (startsAt === null || specialty === undefined) {
      return null;
    }
    const assigned = this.assignment.hasValue() ? this.assignment.value() : null;
    const doctor = this.chosenDoctor();
    return {
      specialty: specialty.name,
      date: formatLongDate(startsAt),
      time: formatTime(startsAt),
      doctorName: doctor?.fullName ?? assigned?.doctorName ?? null,
      fee: doctor?.consultationFee ?? assigned?.consultationFee ?? null,
    };
  });

  constructor() {
    this.schedulingRules.ensureLoaded();
    // Tras un cambio de filtros, si el médico elegido ya no está en la lista se quita la selección y vuelve a
    // "Cualquier médico disponible". Cambiar de página no cuenta: solo se revisa una vez por cambio de filtros.
    effect(() => {
      const loaded = this.doctors.hasValue() && !this.doctors.isLoading();
      const list = this.doctorList();
      if (!this.verifySelection || !loaded) {
        return;
      }
      this.verifySelection = false;
      const chosen = untracked(() => this.doctorId());
      if (chosen !== null && !list.some((item) => item.id === chosen)) {
        untracked(() => this.chooseDoctor(null));
      }
    });
    // Con ?medico=ID: elige al médico y su primera especialidad, una sola vez.
    let applied = false;
    effect(() => {
      if (!applied && this.preselected.hasValue()) {
        const doctor = this.preselected.value();
        applied = true;
        untracked(() => {
          this.specialtyId.set(doctor.specialties[0]?.id ?? null);
          this.doctorId.set(doctor.id);
        });
      }
    });
    this.reason.valueChanges.subscribe(() => this.errors.clearField('reason'));
  }

  protected setStep(step: BookingStep): void {
    if (step <= this.maxStep()) {
      this.step.set(step);
    }
  }

  private goTo(step: BookingStep): void {
    this.maxStep.update((current) => (step > current ? step : current));
    this.step.set(step);
  }

  protected onSpecialtyChange(event: Event): void {
    this.specialtyId.set(parseId((event.target as HTMLSelectElement).value));
    if (this.specialtyId() === null) {
      this.chooseDoctor(null);
    }
    this.resetChoice();
  }

  protected onProvinceChange(event: Event): void {
    this.provinceId.set(parseId((event.target as HTMLSelectElement).value));
    this.municipalityId.set(null);
    this.resetChoice();
  }

  protected onMunicipalityChange(event: Event): void {
    this.municipalityId.set(parseId((event.target as HTMLSelectElement).value));
    this.resetChoice();
  }

  /**
   * Cambiar los filtros vuelve a la primera página y pide pasar otra vez por los horarios. El médico elegido se
   * conserva mientras siga en la lista; si deja de estar, se quita al llegar los resultados.
   */
  private resetChoice(): void {
    this.doctorPage.set(1);
    this.maxStep.set(1);
    this.verifySelection = true;
  }

  /** Si el médico de ?medico= atiende la especialidad y está en la zona elegida, puede mostrarse aunque no esté en la página. */
  private matchesFilters(doctor: DoctorProfile): boolean {
    const specialtyId = this.specialtyId();
    const provinceId = this.provinceId();
    const municipalityId = this.municipalityId();
    return (
      specialtyId !== null &&
      doctor.specialties.some((item) => item.id === specialtyId) &&
      (provinceId === null || doctor.province.id === provinceId) &&
      (municipalityId === null || doctor.municipality.id === municipalityId)
    );
  }

  protected chooseDoctor(id: number | null): void {
    if (id !== this.doctorId()) {
      this.selectedSlot.set(null);
    }
    this.doctorId.set(id);
  }

  protected goToSlots(): void {
    this.goTo(2);
  }

  protected goToConfirm(): void {
    if (this.selectedSlot() !== null) {
      this.goTo(3);
    }
  }

  protected specialtyNames(doctor: { readonly specialties: readonly { readonly name: string }[] }): string {
    return doctor.specialties.map((item) => item.name).join(', ');
  }

  protected async request(event: Event): Promise<void> {
    event.preventDefault();
    const specialtyId = this.specialtyId();
    const startsAt = this.selectedSlot();
    if (specialtyId === null || startsAt === null) {
      return;
    }
    const assigned = this.assignment.hasValue() ? this.assignment.value() : null;
    if (this.doctorId() === null && assigned === null) {
      return;
    }

    const reason = this.reason.value.trim();
    const body: AppointmentRequestBody = {
      specialtyId,
      startsAt,
      doctorId: this.doctorId(),
      assignedDoctorId: this.doctorId() === null ? (assigned?.doctorId ?? null) : null,
      provinceId: this.provinceId(),
      municipalityId: this.municipalityId(),
      reasonForVisit: reason === '' ? null : reason,
    };

    this.errors.clear();
    let created: RequestedAppointment | typeof BUSY;
    try {
      created = await runGuarded(this.saving, this.appointments.request(body));
      if (created === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }

    const message = created.doctorChanged
      ? `El médico que te mostramos ya no tenía libre ese horario, así que te asignamos a ${created.doctorName}. Te avisaremos por correo cuando lo confirme.`
      : 'Te avisaremos por correo cuando el médico la confirme.';
    this.toasts.show('success', 'Cita solicitada', message);
    await this.router.navigate(['/citas'], { queryParams: { cita: created.appointmentId } });
  }
}
