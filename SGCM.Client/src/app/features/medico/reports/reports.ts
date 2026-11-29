import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/ui/toast.service';
import { formatRowDate } from '../../../shared/mock/appointment-rows';
import { Pagination } from '../../../shared/pagination/pagination';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { StatusBadge } from '../../../shared/status/status-badge';
import {
  REPORT_DIRECTIONS, REPORT_PAGE_SIZE, REPORT_ROWS, REPORT_SORTS, REPORT_SPECIALTIES, REPORT_TOTAL, REPORT_TYPES,
} from './reports.mock';

/** Reportes de citas del médico con filtros y descarga en PDF, Excel o Word. */
@Component({
  selector: 'app-reports',
  imports: [Pagination, StatusBadge, SkeletonTable],
  templateUrl: './reports.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsPage {
  private readonly toasts = inject(ToastService);

  protected readonly types = REPORT_TYPES;
  protected readonly specialties = REPORT_SPECIALTIES;
  protected readonly sorts = REPORT_SORTS;
  protected readonly directions = REPORT_DIRECTIONS;
  protected readonly rows = REPORT_ROWS;
  protected readonly total = REPORT_TOTAL;
  protected readonly pageSize = REPORT_PAGE_SIZE;
  protected readonly page = signal(1);
  protected readonly loading = signal(false);
  protected readonly formatDate = formatRowDate;

  protected generate(event: Event): void {
    event.preventDefault();
    this.toasts.show('success', 'Reporte generado', 'Ya puedes descargarlo en PDF, Excel o Word.');
  }
}
