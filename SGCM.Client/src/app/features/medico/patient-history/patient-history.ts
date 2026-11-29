import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import { HistoryTimeline } from '../../../shared/history-timeline/history-timeline';
import { HISTORY_MOCK } from '../../../shared/mock/history.mock';

/** Historial de un paciente y registro de la consulta de hoy, desde la vista del médico. */
@Component({
  selector: 'app-patient-history-doctor',
  imports: [RouterLink, HistoryTimeline],
  templateUrl: './patient-history.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorPatientHistoryPage {
  private readonly toasts = inject(ToastService);

  protected readonly entries = HISTORY_MOCK;
  protected readonly loading = signal(false);
  protected readonly patientName = 'María Rodríguez';
  protected readonly consultation = 'Lunes 30 nov, 10:00 a 12:00. Cardiología.';
  protected readonly diagnosis = 'Hipertensión arterial grado 1.';
  protected readonly treatment = 'Losartán 50 mg cada 24 horas. Dieta baja en sodio.';
  protected readonly notes = 'Control en 4 semanas con registro de presión en casa.';

  protected save(event: Event): void {
    event.preventDefault();
    this.toasts.show('success', 'Historial guardado', 'Se registró la consulta de hoy.');
  }
}
