import { DestroyRef, signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { debouncedSearch } from './debounced-search';
import { BUSY, runGuarded } from './guarded-run';
import { placeError } from './place-error';
import { ServerErrors } from './server-errors';

const apiError = (code: string | null, status = 400) => ({ status, code, message: 'Mensaje de la API.' });

describe('ServerErrors', () => {
  const patterns = [[/^Patient\.Phone/, 'phone']] as const;

  it('ubica el error en su campo y lo quita al editar ese campo', () => {
    const errors = new ServerErrors(patterns);

    errors.show(apiError('Patient.PhoneInvalid'));
    expect(errors.forField('phone')).toBe('Mensaje de la API.');
    expect(errors.topError()).toBeNull();

    errors.clearField('phone');
    expect(errors.forField('phone')).toBeNull();
  });

  it('manda arriba del formulario lo que no se identifica por su code', () => {
    const errors = new ServerErrors(patterns);

    errors.show(apiError('Patient.ProfileNotFound', 404));
    expect(errors.topError()).toBe('Mensaje de la API.');

    errors.clear();
    expect(errors.topError()).toBeNull();
  });

  it('placeError no falla con un error sin code', () => {
    expect(placeError(apiError(null, 0), patterns).field).toBeNull();
  });
});

describe('runGuarded', () => {
  it('apaga la bandera al terminar, bien o mal', async () => {
    const busy = signal(false);

    expect(await runGuarded(busy, of('ok'))).toBe('ok');
    expect(busy()).toBe(false);
    await expect(runGuarded(busy, throwError(() => new Error('falla')))).rejects.toThrow('falla');
    expect(busy()).toBe(false);
  });

  it('no envía una segunda petición mientras hay una en curso', async () => {
    const busy = signal(true);
    let sent = false;

    const result = await runGuarded(busy, new (await import('rxjs')).Observable<string>((subscriber) => {
      sent = true;
      subscriber.next('x');
      subscriber.complete();
    }));

    expect(result).toBe(BUSY);
    expect(sent).toBe(false);
    expect(busy()).toBe(true);
  });
});

describe('debouncedSearch', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = (current: string) => {
    const applied: string[] = [];
    let destroy: () => void = () => undefined;
    const destroyRef = { onDestroy: (callback: () => void) => (destroy = callback) } as unknown as DestroyRef;
    const search = debouncedSearch(destroyRef, 300, () => current, (value) => applied.push(value));
    return { applied, search, destroy: () => destroy() };
  };

  it('aplica solo el último texto después de la pausa', () => {
    const { applied, search } = setup('');

    search('car');
    search('card');
    vi.advanceTimersByTime(299);
    expect(applied).toEqual([]);
    vi.advanceTimersByTime(1);

    expect(applied).toEqual(['card']);
  });

  it('volver a escribir el mismo texto no repite la consulta', () => {
    const { applied, search } = setup('card');

    search('cardi');
    search('card');
    vi.advanceTimersByTime(300);

    expect(applied).toEqual([]);
  });

  it('cancela el temporizador pendiente al destruirse el componente', () => {
    const { applied, search, destroy } = setup('');

    search('card');
    destroy();
    vi.advanceTimersByTime(1000);

    expect(applied).toEqual([]);
  });
});
