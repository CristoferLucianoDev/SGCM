import { DestroyRef } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMinuteClock } from './minute-clock';

describe('createMinuteClock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('avanza en cada intervalo y se detiene al destruirse el componente', () => {
    let destroy: () => void = () => undefined;
    const destroyRef = { onDestroy: (callback: () => void) => (destroy = callback) } as unknown as DestroyRef;
    const clock = createMinuteClock(destroyRef, 1000);
    const first = clock();

    vi.advanceTimersByTime(1000);
    expect(clock()).toBeGreaterThan(first);

    destroy();
    const stopped = clock();
    vi.advanceTimersByTime(5000);
    expect(clock()).toBe(stopped);
  });
});
