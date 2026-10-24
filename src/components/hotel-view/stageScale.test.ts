import { describe, expect, it } from 'vitest';
import { sharpPixelScale, snapStageOffset, snapStageScale } from './stageScale';

describe('snapStageScale', () => {
    it('snaps a fractional fit down to whole device pixels per image pixel', () => {
        // 1916x913 viewport at 100%: fit 1.108 would blur every 1x sprite.
        expect(snapStageScale(913 / 822, 1)).toBe(1);
        expect(snapStageScale(2.6, 1)).toBe(2);
        expect(snapStageScale(1, 1)).toBe(1);
    });

    it('follows the devicePixelRatio of Windows scaling and browser zoom', () => {
        expect(snapStageScale(0.95, 1.25)).toBeCloseTo(0.8, 10);
        expect(snapStageScale(1.7, 1.25)).toBeCloseTo(1.6, 10);
        expect(snapStageScale(1.2, 0.9)).toBeCloseTo(1 / 0.9, 10);
        expect(snapStageScale(1.3, 1.5)).toBeCloseTo(2 / 3, 10);
        expect(snapStageScale(1.4, 1.5)).toBeCloseTo(4 / 3, 10);
    });

    it('keeps a fit below the first step, so a small screen still sees the whole stage', () => {
        expect(snapStageScale(0.7, 1)).toBe(0.7);
        expect(snapStageScale(0.5, 1.25)).toBe(0.5);
    });

    it('survives missing measurements', () => {
        expect(snapStageScale(0, 1)).toBe(1);
        expect(snapStageScale(Number.NaN, 1)).toBe(1);
        expect(snapStageScale(1.4, 0)).toBe(1.4);
    });
});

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

describe('sharpPixelScale', () => {
    it('pre-scales to the next whole factor of the final device size', () => {
        expect(sharpPixelScale(1.45)).toBe(2);
        expect(sharpPixelScale(1.3 * 1.25)).toBe(2);
        expect(sharpPixelScale(2.6)).toBe(3);
    });

    it('keeps whole factors exact, so a 200% sprite is shown 1:1', () => {
        expect(sharpPixelScale(2)).toBe(2);
        expect(sharpPixelScale(2.0000001)).toBe(2);
        expect(sharpPixelScale(1)).toBe(1);
    });

    it('leaves downscaled and unmeasured sprites alone', () => {
        expect(sharpPixelScale(0.85)).toBe(1);
        expect(sharpPixelScale(Number.NaN)).toBe(1);
    });
});
