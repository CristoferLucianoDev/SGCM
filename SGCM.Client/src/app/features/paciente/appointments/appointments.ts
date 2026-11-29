import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppointmentDetail } from '../../../shared/appointment-drawer/appointment-detail';
import { AppointmentDrawer } from '../../../shared/appointment-drawer/appointment-drawer';
import { Pagination } from '../../../shared/pagination/pagination';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { StatusBadge } from '../../../shared/status/status-badge';
import { AppointmentRow, formatRowDate, rowToDetail, STATUS_FILTER_OPTIONS } from '../../../shared/mock/appointment-rows';
import { PAGE_SIZE, PATIENT_APPOINTMENTS } from './appointments.mock';

/** Listado de citas del paciente con filtros, paginación y panel de detalle. */
@Component({
  selector: 'app-patient-appointments',
  imports: [RouterLink, Pagination, StatusBadge, SkeletonTable, AppointmentDrawer],
  templateUrl: './appointments.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientAppointmentsPage {
  protected readonly statusOptions = STATUS_FILTER_OPTIONS;
  protected readonly pageSize = PAGE_SIZE;
  protected readonly rows = signal<readonly AppointmentRow[]>(PATIENT_APPOINTMENTS);
  protected readonly page = signal(1);
  protected readonly loading = signal(false);
  protected readonly selected = signal<AppointmentDetail | null>(null);
  protected readonly visibleRows = computed(() => {
    const start = (this.page() - 1) * PAGE_SIZE;
    return this.rows().slice(start, start + PAGE_SIZE);
  });

  protected readonly formatDate = formatRowDate;

  protected open(row: AppointmentRow): void {
    this.selected.set(rowToDetail(row));
  }
}
