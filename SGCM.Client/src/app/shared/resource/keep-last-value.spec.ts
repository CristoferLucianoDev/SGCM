import { EnvironmentInjector, ResourceRef, ResourceStatus, runInInjectionContext, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { keepLastValue } from './keep-last-value';

/** Recurso de mentira con las señales que lee `keepLastValue`. */
function fakeResource() {
  const status = signal<ResourceStatus>('loading');
  const value = signal<string[] | undefined>(undefined);
  const error = signal<unknown>(undefined);
  const resource = {
    status, error,
    value: () => {
      if (status() === 'error') {
        throw new Error('Leer el valor de un recurso en error lanza una excepción.');
      }
      return value();
    },
    hasValue: () => status() === 'resolved' || status() === 'reloading' || status() === 'local',
  } as unknown as ResourceRef<string[] | undefined>;
  return { resource, status, value, error };
}

describe('keepLastValue', () => {
  const setup = () => {
    const fake = fakeResource();
    const errors: unknown[] = [];
    const kept = runInInjectionContext(TestBed.inject(EnvironmentInjector), () =>
      keepLastValue(fake.resource, (error) => errors.push(error)),
    );
    return { ...fake, kept, errors };
  };

  it('la primera carga muestra el esqueleto y un fallo sin datos bloquea la pantalla', () => {
    const { kept, status, error } = setup();
    TestBed.tick();
    expect(kept.initialLoading()).toBe(true);

    status.set('error');
    error.set(new Error('sin conexión'));
    TestBed.tick();

    expect(kept.blockingError()).toBeInstanceOf(Error);
    expect(kept.data()).toBeUndefined();
  });

  it('recargar con datos no muestra el esqueleto', () => {
    const { kept, status, value } = setup();
    value.set(['a']);
    status.set('resolved');
    TestBed.tick();

    status.set('reloading');
    TestBed.tick();

    expect(kept.initialLoading()).toBe(false);
    expect(kept.data()).toEqual(['a']);
  });

  it('si la recarga falla, conserva los datos, no bloquea la pantalla y avisa una vez', () => {
    const { kept, status, value, error, errors } = setup();
    value.set(['a']);
    status.set('resolved');
    TestBed.tick();

    status.set('error');
    error.set(new Error('500'));
    TestBed.tick();

    expect(kept.data()).toEqual(['a']);
    expect(kept.blockingError()).toBeUndefined();
    expect(errors).toHaveLength(1);
  });

  it('al cambiar los parámetros los datos anteriores dejan de valer', () => {
    const { kept, status, value } = setup();
    value.set(['a']);
    status.set('resolved');
    TestBed.tick();

    status.set('loading');
    TestBed.tick();

    expect(kept.data()).toBeUndefined();
    expect(kept.initialLoading()).toBe(true);
  });
});
