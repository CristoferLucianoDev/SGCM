import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface Toast {
  readonly id: number;
  readonly type: ToastType;
  readonly title: string;
  readonly message: string;
}

/** Los errores duran más para que alcancen a leerse. */
const DURATION_MS: Record<ToastType, number> = { success: 5000, info: 5000, warning: 7000, error: 8000 };
const MAX_VISIBLE = 3;

/** Cola de notificaciones: se cierran solas y nunca hay más de tres a la vez. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly items = signal<readonly Toast[]>([]);
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  readonly toasts = this.items.asReadonly();

  show(type: ToastType, title: string, message: string): void {
    const toast: Toast = { id: this.nextId++, type, title, message };
    this.items.update((current) => {
      const next = [...current, toast];
      next.slice(0, -MAX_VISIBLE).forEach((evicted) => this.clearTimer(evicted.id));
      return next.slice(-MAX_VISIBLE);
    });
    this.timers.set(toast.id, setTimeout(() => this.dismiss(toast.id), DURATION_MS[type]));
  }

  dismiss(id: number): void {
    this.clearTimer(id);
    this.items.update((current) => current.filter((toast) => toast.id !== id));
  }

  private clearTimer(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
  }
}
