import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../../core/http/api-error.service';
import { formatFee, initialsOf } from '../../../../shared/format/format';
import { SkeletonRows } from '../../../../shared/skeleton/skeleton';
import { DoctorsApiService } from '../../doctors-api.service';

const NOT_FOUND = 404;

/**
 * Perfil público de un médico en un `<dialog>` modal. Se abre mientras `doctorId` tenga valor y avisa
 * con `closed` cuando el usuario lo cierra (botón, Escape o clic en el fondo). Reservar lleva a
 * `/agendar` con el médico en la URL; sin sesión, el guard lleva al login y regresa a esa URL.
 */
@Component({
  selector: 'app-doctor-profile-dialog',
  imports: [RouterLink, SkeletonRows],
  templateUrl: './doctor-profile-dialog.html',
  styleUrl: './doctor-profile-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorProfileDialog {
  private readonly doctorsApi = inject(DoctorsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly doctorId = input<number | null>(null);
  readonly closed = output<void>();

  protected readonly profile = rxResource({
    params: () => this.doctorId() ?? undefined,
    stream: ({ params }) => this.doctorsApi.getProfile(params),
  });
  protected readonly notFound = computed(() => {
    const error = this.profile.error();
    return error instanceof HttpErrorResponse && error.status === NOT_FOUND;
  });
  protected readonly errorMessage = computed(() => {
    const error = this.profile.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });

  protected readonly initialsOf = initialsOf;
  protected readonly formatFee = formatFee;

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      const open = this.doctorId() !== null;
      if (open && !element.open) {
        element.showModal();
      } else if (!open && element.open) {
        element.close();
      }
    });
  }

  /** Escape y el cierre programático disparan `close`; solo avisa si el padre aún lo considera abierto. */
  protected onClose(): void {
    if (this.doctorId() !== null) {
      this.closed.emit();
    }
  }

  /** Un clic en el fondo oscurece el `<dialog>` mismo, no su contenido. */
  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.closed.emit();
    }
  }

  protected specialtyNames(names: readonly { readonly name: string }[]): string {
    return names.map((item) => item.name).join(', ');
  }

  protected yearsLabel(years: number): string {
    return years === 1 ? '1 año de experiencia' : `${years} años de experiencia`;
  }
}
