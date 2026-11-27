import { describe, expect, it } from 'vitest';
import { snapStageOffset } from './stageScale';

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
