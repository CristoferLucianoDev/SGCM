import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { formatShortDate, formatTime, formatTimeRange } from '../../../core/time/business-time';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { HistoryTimeline } from '../../../shared/history-timeline/history-timeline';
import { HistoryEntry } from '../../../shared/history-timeline/history-entry';
import { MedicalHistoryEntry } from '../paciente.models';
import { PatientProfileApiService } from '../patient-profile-api.service';

const NO_TEXT = 'Sin dato.';

/** Pasa una entrada de la API al formato que dibuja la línea de tiempo, con fechas en la zona del negocio. */
export function toTimelineEntry(entry: MedicalHistoryEntry): HistoryEntry {
  const version = entry.currentVersion;
  return {
    when: formatShortDate(entry.startsAt),
    time: formatTimeRange(entry.startsAt, entry.endsAt),
    doctor: entry.doctorName,
    specialty: entry.specialtyName,
    record:
      entry.hasMedicalRecord && version !== null
        ? {
            diagnosis: version.diagnosis ?? NO_TEXT,
            treatment: version.treatment ?? NO_TEXT,
            notes: version.notes ?? NO_TEXT,
            previousVersions: entry.previousVersions.map((previous) => ({
              when: `${formatShortDate(previous.createdAt)}, ${formatTime(previous.createdAt)}`,
              diagnosis: previous.diagnosis ?? NO_TEXT,
              treatment: previous.treatment ?? NO_TEXT,
              notes: previous.notes ?? NO_TEXT,
            })),
          }
        : null,
  };
}

/** Historial médico del paciente. */
@Component({
  selector: 'app-patient-history',
  imports: [HistoryTimeline],
  template: `
    <div class="page-head"><div><h1>Mi historial médico</h1></div></div>
    <div class="panel">
      @if (errorMessage(); as message) {
        <div class="state" role="alert">
          <p>{{ message }}</p>
          <button class="btn btn-sm" type="button" (click)="history.reload()">Reintentar</button>
        </div>
      } @else if (history.hasValue() && entries().length === 0) {
        <div class="state"><p>Todavía no tienes registros en tu historial médico. Aparecerán aquí después de tus consultas.</p></div>
      } @else {
        <app-history-timeline [entries]="entries()" [loading]="history.isLoading()" />
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientHistoryPage {
  private readonly api = inject(PatientProfileApiService);
  private readonly apiErrors = inject(ApiErrorService);

  protected readonly history = rxResource({ stream: () => this.api.medicalHistory() });
  protected readonly entries = computed(() =>
    this.history.hasValue() ? this.history.value().entries.map(toTimelineEntry) : [],
  );
  protected readonly errorMessage = computed(() => {
    const error = this.history.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
}
