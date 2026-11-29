import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/ui/toast.service';
import { PresetConfirmService } from '../../../shared/mock/preset-confirm.service';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { NEW_TEMPLATE_BODY, REMINDER_TEMPLATES, TEMPLATE_PLACEHOLDERS_HINT } from './reminders.mock';

/** Plantillas de recordatorio del médico: listado, desactivación y alta de una plantilla nueva. */
@Component({
  selector: 'app-reminders',
  imports: [SkeletonRows],
  templateUrl: './reminders.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RemindersPage {
  private readonly toasts = inject(ToastService);
  private readonly presets = inject(PresetConfirmService);

  protected readonly templates = REMINDER_TEMPLATES;
  protected readonly newBody = NEW_TEMPLATE_BODY;
  protected readonly hint = TEMPLATE_PLACEHOLDERS_HINT;
  protected readonly loading = signal(false);

  protected deactivate(): void {
    void this.presets.run('deactivate-template');
  }

  protected save(event: Event): void {
    event.preventDefault();
    this.toasts.show('success', 'Plantilla guardada', 'Ya puedes usarla en tus recordatorios.');
  }
}
