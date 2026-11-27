import { describe, expect, it } from 'vitest';
import { snapCentredOffset, snapStageOffset } from './stageScale';

describe('snapStageOffset', () => {
    it('centres on a whole device pixel', () => {
        expect(snapStageOffset(89, 1)).toBe(45);
        expect(snapStageOffset(89, 1.25)).toBeCloseTo(44.8, 10);
        expect(snapStageOffset(744, 1)).toBe(372);
    });

    it('never goes negative', () => {
        expect(snapStageOffset(-30, 1)).toBe(0);
    });
});

describe('snapCentredOffset', () => {
    it('matches the stage offset while the canvas fits', () => {
        expect(snapCentredOffset(89, 1.25)).toBe(snapStageOffset(89, 1.25));
        expect(snapCentredOffset(744, 1)).toBe(372);
    });

    it('keeps a canvas wider than the screen centred, on a whole device pixel', () => {
        // The 1172-wide figures canvas at the scene scale of a phone held upright: 412x915 at dpr 2.625.
        const offset = snapCentredOffset(412 - (1172 * (915 / 822)), 2.625);

        expect(offset).toBeCloseTo(-446.1, 0);
        expect(offset * 2.625).toBeCloseTo(Math.round(offset * 2.625), 10);
    });
});
