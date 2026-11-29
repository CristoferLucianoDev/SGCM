import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

/**
 * Campo de correo de los formularios de acceso: etiqueta e icono a la izquierda. El mensaje de
 * error y la ayuda se asocian al input con aria-describedby. Las contraseñas usan `PasswordField`.
 */
@Component({
  selector: 'app-icon-input',
  imports: [ReactiveFormsModule],
  templateUrl: './icon-input.html',
  styleUrl: './icon-input.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconInput {
  readonly control = input.required<FormControl<string>>();
  readonly inputId = input.required<string>();
  readonly label = input.required<string>();
  /** Símbolo del sprite que se dibuja a la izquierda. */
  readonly icon = input('i-mail');
  readonly autocomplete = input('off');
  readonly placeholder = input('');
  readonly hint = input<string | null>(null);
  /** Mensaje de error ya resuelto; `null` cuando el campo es válido o no se tocó. */
  readonly error = input<string | null>(null);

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
}
