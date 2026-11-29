import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { HistoryTimeline } from '../../../shared/history-timeline/history-timeline';
import { HISTORY_MOCK } from '../../../shared/mock/history.mock';

/** Historial médico del paciente. */
@Component({
  selector: 'app-patient-history',
  imports: [HistoryTimeline],
  template: `
    <div class="page-head"><div><h1>Mi historial médico</h1></div></div>
    <div class="panel"><app-history-timeline [entries]="entries" [loading]="loading()" /></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientHistoryPage {
  protected readonly entries = HISTORY_MOCK;
  protected readonly loading = signal(false);
}
