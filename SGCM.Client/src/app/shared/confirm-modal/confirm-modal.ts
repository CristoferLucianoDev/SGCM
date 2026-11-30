import {
  ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild,
} from '@angular/core';
import { ConfirmRequest, ConfirmService } from '../../core/ui/confirm.service';
import { LoadingButton } from '../loading-button/loading-button';

/** Modal de confirmación sobre `<dialog>`: la plataforma resuelve el foco, Escape y el fondo. */
@Component({
  selector: 'app-confirm-modal',
  imports: [LoadingButton],
  templateUrl: './confirm-modal.html',
  styleUrl: './confirm-modal.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmModal {
  protected readonly confirmService = inject(ConfirmService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly reasonInput = viewChild<ElementRef<HTMLTextAreaElement>>('reasonInput');
  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');

  protected readonly busy = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  /** Error de la API que corresponde al campo del motivo; se muestra junto a él. */
  protected readonly reasonError = signal<string | null>(null);
  protected readonly reason = signal('');

  constructor() {
    effect(() => {
      const request = this.confirmService.request();
      const dialog = this.dialog().nativeElement;
      if (request !== null && !dialog.open) {
        this.busy.set(false);
        this.errorMessage.set(null);
        this.reasonError.set(null);
        this.reason.set('');
        dialog.showModal();
        // El contenido se pinta en este mismo ciclo, después del efecto: se enfoca en el siguiente turno.
        setTimeout(() => (this.reasonInput() ?? this.cancelButton())?.nativeElement.focus());
      } else if (request === null && dialog.open) {
        dialog.close();
      }
    });
  }

  protected async confirm(request: ConfirmRequest): Promise<void> {
    const action = request.options.action;
    if (action === undefined) {
      request.resolve(true);
      return;
    }

    this.busy.set(true);
    this.errorMessage.set(null);
    this.reasonError.set(null);
    try {
      await action(this.reason().trim());
      request.resolve(true);
    } catch (error: unknown) {
      const message = readMessage(error);
      const code = readCode(error);
      if (code !== null && request.options.reason?.errorCodes?.test(code) === true) {
        this.reasonError.set(message);
      } else {
        this.errorMessage.set(message);
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected cancel(request: ConfirmRequest): void {
    if (!this.busy()) {
      request.resolve(false);
    }
  }

  /** Un clic en el fondo oscurece el `<dialog>` mismo, no su contenido. */
  protected onBackdropClick(event: MouseEvent, request: ConfirmRequest): void {
    if (event.target === this.dialog().nativeElement) {
      this.cancel(request);
    }
  }

  /** Escape cierra el diálogo nativo; se sincroniza con el servicio para no dejarlo colgado. */
  protected onNativeCancel(event: Event, request: ConfirmRequest): void {
    event.preventDefault();
    this.cancel(request);
  }

  protected onReasonInput(event: Event): void {
    this.reason.set((event.target as HTMLTextAreaElement).value);
    this.reasonError.set(null);
  }
}

function readCode(error: unknown): string | null {
  const code = typeof error === 'object' && error !== null && 'code' in error ? (error as { code: unknown }).code : null;
  return typeof code === 'string' ? code : null;
}

function readMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === 'string' && message.length > 0) {
      return message;
    }
  }
  return 'No pudimos completar la acción. Inténtalo de nuevo.';
}
