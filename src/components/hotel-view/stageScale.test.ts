import { describe, expect, it } from 'vitest';
import { snapStageOffset } from './stageScale';

describe('snapStageOffset', () => {
    it('centres on a whole device pixel', () => {
        expect(snapStageOffset(89, 1)).toBe(45);
        expect(snapStageOffset(89, 1.25)).toBeCloseTo(44.8, 10);
        expect(snapStageOffset(744, 1)).toBe(372);
    });

    it('rests the stage on the far edge when given the whole free space', () => {
        // A phone held upright: 355x768 at dpr 3, the stage is 249 px tall.
        expect(snapStageOffset(768 - (822 * (355 / 1172)), 3, 1)).toBeCloseTo(519, 10);
        expect(snapStageOffset(0, 3, 1)).toBe(0);
    });

    it('never goes negative', () => {
        expect(snapStageOffset(-30, 1)).toBe(0);
    });
});
