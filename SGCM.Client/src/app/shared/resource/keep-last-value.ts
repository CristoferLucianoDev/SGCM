import { computed, effect, ResourceRef, Signal, signal, untracked } from '@angular/core';

/** Vista de un recurso que no pierde los datos ya mostrados cuando una recarga falla. */
export interface KeptResource<T> {
  /** Último valor recibido; sigue ahí aunque la recarga posterior falle. */
  readonly data: Signal<T | undefined>;
  /** Solo la primera carga y los cambios de parámetros muestran el esqueleto; recargar no. */
  readonly initialLoading: Signal<boolean>;
  /** Error que reemplaza la pantalla: solo si todavía no hay datos que mostrar. */
  readonly blockingError: Signal<unknown>;
}

/**
 * Hace que un recurso conserve su último valor: si una recarga (por ejemplo, después de guardar)
 * falla, la lista sigue mostrando lo que ya tenía y se avisa con `onReloadError` en vez de
 * reemplazarla por la pantalla de error.
 *
 * @param resource Recurso a envolver.
 * @param onReloadError Se llama una vez por cada fallo de recarga con datos ya mostrados.
 */
export function keepLastValue<T>(
  resource: ResourceRef<T | undefined>,
  onReloadError: (error: unknown) => void,
): KeptResource<T> {
  const last = signal<T | undefined>(undefined);

  effect(() => {
    if (resource.hasValue()) {
      last.set(resource.value());
    } else if (resource.status() === 'loading') {
      // Cambiaron los parámetros (otra página u otro filtro): los datos anteriores ya no corresponden.
      last.set(undefined);
    }
  });

  effect(() => {
    const error = resource.error();
    if (error !== undefined && untracked(last) !== undefined) {
      onReloadError(error);
    }
  });

  return {
    data: computed(() => (resource.hasValue() ? resource.value() : last())),
    initialLoading: computed(() => resource.status() === 'loading'),
    blockingError: computed(() => (last() === undefined && !resource.hasValue() ? resource.error() : undefined)),
  };
}
