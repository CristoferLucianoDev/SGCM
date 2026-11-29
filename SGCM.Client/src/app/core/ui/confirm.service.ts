import { Injectable, signal } from '@angular/core';

/** Símbolo del sprite de iconos que se muestra en el modal. */
export type ConfirmIcon = 'm-trash' | 'm-calendar-x' | 'm-user-check' | 'm-lock';

export interface ConfirmOptions {
  readonly icon: ConfirmIcon;
  readonly title: string;
  readonly text: string;
  /** Pares etiqueta y valor que se muestran para que el usuario revise antes de confirmar. */
  readonly data?: readonly (readonly [label: string, value: string])[];
  /** Campo de texto para el motivo; si se omite, el modal no lo muestra. */
  readonly reason?: { readonly label: string; readonly hint?: string };
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly loadingLabel: string;
  /** Una acción destructiva usa el tono rojo; una de confirmación de datos, el verde. */
  readonly tone?: 'danger' | 'primary';
  /**
   * Operación que se ejecuta al confirmar. El modal muestra la carga mientras dura y se cierra
   * si termina bien; si rechaza con un objeto que tenga `message`, se queda abierto mostrándolo.
   */
  readonly action?: (reason: string) => Promise<void>;
}

export interface ConfirmRequest {
  readonly options: ConfirmOptions;
  readonly resolve: (confirmed: boolean) => void;
}

/** Servicio para pedir confirmación antes de acciones que no se pueden deshacer. */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly pending = signal<ConfirmRequest | null>(null);

  readonly request = this.pending.asReadonly();

  /** @returns `true` si el usuario confirmó (y la acción, si hay, terminó bien). */
  confirm(options: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.pending.set({
        options,
        resolve: (confirmed) => {
          this.pending.set(null);
          resolve(confirmed);
        },
      });
    });
  }
}
