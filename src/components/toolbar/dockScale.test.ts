import { describe, expect, it } from 'vitest';
import { resolveDockScale } from './dockScale';

describe('dock scale', () => {
    it('is 1x at 768px on a 1:1 display, with the face baked at 2x', () => {
        expect(resolveDockScale(768, 1)).toEqual({ scale: 1, faceFactor: 2 });
        expect(resolveDockScale(600, 1)).toEqual({ scale: 1, faceFactor: 2 });
    });

    it('snaps a 1080p viewport to 1.5x, never the fractional 1.4', () => {
        expect(resolveDockScale(1080, 1)).toEqual({ scale: 1.5, faceFactor: 3 });
        expect(resolveDockScale(1000, 1)).toEqual({ scale: 1.5, faceFactor: 3 });
        expect(resolveDockScale(900, 1)).toEqual({ scale: 1, faceFactor: 2 });
    });

    it('keeps the face on whole device pixels under Windows scaling', () => {
        expect(resolveDockScale(768, 1.25)).toEqual({ scale: 1.2, faceFactor: 3 });
        expect(resolveDockScale(768, 1.5)).toEqual({ scale: 1, faceFactor: 3 });
        expect(resolveDockScale(1080, 1.5)).toEqual({ scale: 1.3333, faceFactor: 4 });
        expect(resolveDockScale(768, 2)).toEqual({ scale: 1, faceFactor: 4 });
    });

    it('always maps 92px * scale * dpr onto a multiple of the 46px window', () => {
        for (const dpr of [1, 1.1, 1.25, 1.5, 1.75, 2, 2.5]) {
            for (const height of [500, 768, 900, 1080, 1440]) {
                const { scale, faceFactor } = resolveDockScale(height, dpr);

                expect(scale).toBeGreaterThanOrEqual(1);
                expect((92 * scale * dpr) / 46).toBeCloseTo(faceFactor, 2);
            }
        }
    });

    it('falls back to a 1:1 display when the ratio is unusable', () => {
        expect(resolveDockScale(768, 0)).toEqual({ scale: 1, faceFactor: 2 });
        expect(resolveDockScale(768, Number.NaN)).toEqual({ scale: 1, faceFactor: 2 });
    });
});
