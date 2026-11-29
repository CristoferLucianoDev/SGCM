import {
  ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, effect, inject, input, output,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../core/ui/toast.service';
import { PresetConfirmService } from '../mock/preset-confirm.service';
import { StatusBadge } from '../status/status-badge';
import { DRAWER_ACTIONS, DrawerAction } from './appointment-actions.mock';
import { AppointmentDetail, DrawerRole } from './appointment-detail';

/** Panel lateral con el detalle de una cita y las acciones que permite su estado. */
@Component({
  selector: 'app-appointment-drawer',
  imports: [StatusBadge],
  templateUrl: './appointment-drawer.html',
  styleUrl: './appointment-drawer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentDrawer {
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly presets = inject(PresetConfirmService);
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');

  /** Cita a mostrar; `null` mantiene el panel cerrado. */
  readonly appointment = input<AppointmentDetail | null>(null);
  readonly role = input.required<DrawerRole>();
  readonly closed = output<void>();

  /** Elemento que tenía el foco al abrir, para devolvérselo al cerrar. */
  private lastFocus: HTMLElement | null = null;

  protected readonly isOpen = computed(() => this.appointment() !== null);
  protected readonly actionSet = computed(() => {
    const appointment = this.appointment();
    if (appointment === null) {
      return null;
    }
    const key = appointment.live && this.role() === 'doctor' ? 'live' : appointment.status;
    return DRAWER_ACTIONS[this.role()][key] ?? { actions: [] };
  });
  protected readonly title = computed(() => {
    const appointment = this.appointment();
    if (appointment === null) {
      return '';
    }
    return this.role() === 'doctor' ? appointment.title : `${appointment.specialty} con ${appointment.title}`;
  });
  protected readonly otherLabel = computed(() => (this.role() === 'doctor' ? 'Paciente' : 'Médico'));
  protected readonly initials = computed(() =>
    (this.appointment()?.title ?? '')
      .replace(/^Dra?\.\s/, '')
      .split(' ')
      .map((word) => word[0])
      .join('')
      .slice(0, 2),
  );

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        queueMicrotask(() => this.closeButton().nativeElement.focus());
      }
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.isOpen()) {
      this.close();
    }
  }

  protected close(): void {
    this.closed.emit();
    this.lastFocus?.focus();
  }

  protected async run(action: DrawerAction): Promise<void> {
    const outcome = action.effect;
    switch (outcome.kind) {
      case 'navigate':
        this.close();
        await this.router.navigateByUrl(outcome.url);
        break;
      case 'toast':
        this.toasts.show(...outcome.toast);
        break;
      case 'confirm':
        if (await this.presets.run(outcome.preset)) {
          this.close();
        }
        break;
      case 'none':
        break;
    }
  }

  protected buttonClass(action: DrawerAction): string {
    return { primary: 'btn', ghost: 'btn btn-ghost', danger: 'btn btn-danger' }[action.variant];
  }
}
