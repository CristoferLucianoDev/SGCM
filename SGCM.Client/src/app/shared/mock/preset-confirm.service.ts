import { inject, Injectable } from '@angular/core';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { CONFIRM_PRESETS, ConfirmPreset, ConfirmPresetKey } from './confirm-presets.mock';

/** Abre una confirmación de `CONFIRM_PRESETS` y muestra su aviso al confirmar. */
@Injectable({ providedIn: 'root' })
export class PresetConfirmService {
  private readonly confirmService = inject(ConfirmService);
  private readonly toasts = inject(ToastService);

  /**
   * @param key Confirmación a mostrar.
   * @param name Texto que reemplaza `{name}` en los mensajes.
   * @returns `true` si el usuario confirmó.
   */
  async run(key: ConfirmPresetKey, name = ''): Promise<boolean> {
    const preset: ConfirmPreset = CONFIRM_PRESETS[key];
    const fill = (text: string): string => text.replaceAll('{name}', name);

    const confirmed = await this.confirmService.confirm({
      ...preset.options,
      title: fill(preset.options.title),
      text: fill(preset.options.text),
    });
    if (confirmed) {
      const [type, title, message] = preset.toast;
      this.toasts.show(type, fill(title), fill(message));
    }
    return confirmed;
  }
}
