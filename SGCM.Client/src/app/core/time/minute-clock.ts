import { DestroyRef, Signal, signal } from '@angular/core';

const MINUTE_MS = 60_000;

/**
 * Reloj que avanza cada minuto: las vistas que dependen de la hora (la cita en curso, la línea de "ahora", lo próximo)
 * se actualizan sin recargar la página. El temporizador se cancela al destruirse el componente.
 *
 * @param destroyRef Ciclo de vida del componente que lo usa.
 * @param tickMs Intervalo entre lecturas; por defecto, un minuto.
 * @returns Señal con los milisegundos de la hora actual.
 */
export function createMinuteClock(destroyRef: DestroyRef, tickMs: number = MINUTE_MS): Signal<number> {
  const now = signal(Date.now());
  const timer = setInterval(() => now.set(Date.now()), tickMs);
  destroyRef.onDestroy(() => clearInterval(timer));
  return now.asReadonly();
}
