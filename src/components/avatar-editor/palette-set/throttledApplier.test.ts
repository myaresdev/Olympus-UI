import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createThrottledApplier } from './throttledApplier';

describe('createThrottledApplier', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('applies the first value at once and the latest one after the interval', () => {
        const applied: number[] = [];
        const applier = createThrottledApplier<number>((value) => applied.push(value), 150);

        applier.push(1);
        applier.push(2);
        applier.push(3);

        expect(applied).toEqual([1]);

        vi.advanceTimersByTime(150);

        expect(applied).toEqual([1, 3]);
    });

    it('keeps one application per interval while values keep coming', () => {
        const applied: number[] = [];
        const applier = createThrottledApplier<number>((value) => applied.push(value), 100);

        for (let tick = 0; tick < 10; tick++) {
            applier.push(tick);
            vi.advanceTimersByTime(25);
        }

        vi.advanceTimersByTime(100);

        expect(applied).toEqual([0, 3, 7, 9]);
    });

    it('drops the pending value on dispose', () => {
        const applied: number[] = [];
        const applier = createThrottledApplier<number>((value) => applied.push(value), 100);

        applier.push(1);
        applier.push(2);
        applier.dispose();
        vi.advanceTimersByTime(200);

        expect(applied).toEqual([1]);
    });
});
