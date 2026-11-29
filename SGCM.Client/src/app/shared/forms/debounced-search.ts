import { DestroyRef } from '@angular/core';

/**
 * Búsqueda con espera: aplica el texto escrito después de una pausa, y solo si cambió respecto al
 * valor ya aplicado, para que volver a escribir lo mismo no repita la consulta ni devuelva a la
 * primera página. El temporizador pendiente se cancela al destruirse el componente.
 *
 * @param destroyRef Ciclo de vida del componente que la usa.
 * @param delayMs Pausa antes de aplicar.
 * @param current Valor ya aplicado.
 * @param apply Se llama con el texto nuevo cuando difiere del aplicado.
 * @returns Función que se invoca con cada texto escrito.
 */
export function debouncedSearch(
  destroyRef: DestroyRef,
  delayMs: number,
  current: () => string,
  apply: (value: string) => void,
): (value: string) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
  destroyRef.onDestroy(clear);

  return (value: string): void => {
    clear();
    timer = setTimeout(() => {
      timer = null;
      if (value !== current()) {
        apply(value);
      }
    }, delayMs);
  };
}
