import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

/**
 * Campo de contraseña de toda la aplicación: etiqueta, botón de ojo para mostrar u ocultar, y
 * bloqueo de copiar y cortar (pegar sigue permitido para los gestores de contraseñas). El campo
 * vuelve a ocultarse al enviar el formulario que lo contiene y al salir de la pantalla.
 * Estilo `auth` (icono a la izquierda, formularios de acceso) o `plain` (campo normal).
 */
@Component({
  selector: 'app-password-field',
  imports: [ReactiveFormsModule],
  templateUrl: './password-field.html',
  styleUrl: './password-field.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordField {
  readonly control = input.required<FormControl<string>>();
  readonly inputId = input.required<string>();
  readonly label = input.required<string>();
  readonly variant = input<'auth' | 'plain'>('plain');
  /** Símbolo del sprite a la izquierda; solo con la variante `auth`. */
  readonly icon = input('m-lock');
  /** `current-password` en el login y `new-password` en los campos de contraseña nueva. */
  readonly autocomplete = input<'current-password' | 'new-password'>('current-password');
  readonly hint = input<string | null>(null);
  /** Mensaje de error ya resuelto; `null` cuando el campo es válido o no se tocó. */
  readonly error = input<string | null>(null);

  protected readonly revealed = signal(false);
  protected readonly describedBy = computed(() => {
    const ids: string[] = [];
    if (this.hint()) {
      ids.push(`${this.inputId()}-hint`);
    }
    if (this.error()) {
      ids.push(`${this.inputId()}-error`);
    }
    return ids.length > 0 ? ids.join(' ') : null;
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    // Después del primer render el campo ya está en el DOM, aunque viva dentro de un @if o @switch.
    afterNextRender(() => {
      const form = host.closest('form');
      if (form === null) {
        return;
      }
      // En captura y sin importar si el formulario es válido: la contraseña no debe quedar visible tras pulsar enviar.
      const hide = (): void => this.revealed.set(false);
      form.addEventListener('submit', hide, true);
      destroyRef.onDestroy(() => form.removeEventListener('submit', hide, true));
    });
  }

  protected toggle(): void {
    this.revealed.update((value) => !value);
  }

  /** Copiar y cortar se bloquean también con la contraseña visible. */
  protected block(event: Event): void {
    event.preventDefault();
  }
}
