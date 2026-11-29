import { signal } from '@angular/core';
import { ApiError } from '../../core/http/api-error.service';
import { FieldPatterns, placeError } from './place-error';

/**
 * Errores de la API de un formulario: los que se identifican por su `code` van en su campo y los
 * demás arriba del formulario. El error de un campo se quita cuando el usuario lo edita.
 */
export class ServerErrors {
  private readonly byField = signal<Readonly<Record<string, string>>>({});
  private readonly top = signal<string | null>(null);

  /** Mensaje para mostrar arriba del formulario, o `null`. */
  readonly topError = this.top.asReadonly();

  constructor(private readonly patterns: FieldPatterns) {}

  /** Mensaje de la API para un campo, o `null`. */
  forField(name: string): string | null {
    return this.byField()[name] ?? null;
  }

  show(error: ApiError): void {
    const placement = placeError(error, this.patterns);
    if (placement.field === null) {
      this.top.set(placement.message);
    } else {
      this.byField.set({ [placement.field]: placement.message });
    }
  }

  clearField(name: string): void {
    if (this.byField()[name] !== undefined) {
      this.byField.update(({ [name]: _removed, ...rest }) => rest);
    }
  }

  clear(): void {
    this.top.set(null);
    this.byField.set({});
  }
}
