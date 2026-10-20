import { describe, expect, it } from 'vitest';
import { getStageFigureDevicePixels, getStageFigureMaxHeight, getStageFigureScale, STAGE_FIGURE_MAX_HEIGHT } from './AvatarEditorStageScale';

describe('getStageFigureScale', () => {
    it('keeps the 2x room scale on 1x screens', () => {
        expect(getStageFigureScale(1)).toBe(2);
    });

    it('lands on whole device pixels per sprite pixel', () => {
        for (const dpr of [1, 1.1, 1.25, 1.5, 1.75, 2, 3]) {
            const devicePixels = getStageFigureScale(dpr) * dpr;

            expect(Math.abs(devicePixels - Math.round(devicePixels))).toBeLessThan(1e-9);
            expect(devicePixels).toBeGreaterThanOrEqual(2);
        }
    });

    it('steps down to 2 device pixels at 125% where 3 would not fit the stage', () => {
        expect(getStageFigureScale(1.25)).toBeCloseTo(1.6);
    });

    it('uses 3 device pixels at 150% and 4 at 200%, both a 2x CSS scale', () => {
        expect(getStageFigureScale(1.5)).toBe(2);
        expect(getStageFigureScale(2)).toBe(2);
    });

    it('reports the whole device pixels the sprite is pre-scaled to', () => {
        expect(getStageFigureDevicePixels(1)).toBe(2);
        expect(getStageFigureDevicePixels(1.25)).toBe(2);
        expect(getStageFigureDevicePixels(1.5)).toBe(3);
        expect(getStageFigureDevicePixels(2)).toBe(4);
    });

    it('falls back to 1x when the ratio is missing', () => {
        expect(getStageFigureScale(0)).toBe(2);
        expect(getStageFigureScale(undefined)).toBe(2);
    });

    it('leaves the default stage its 270px and a shorter one the same inset', () => {
        expect(getStageFigureMaxHeight(0)).toBe(STAGE_FIGURE_MAX_HEIGHT);
        expect(getStageFigureMaxHeight(296)).toBe(STAGE_FIGURE_MAX_HEIGHT);
        expect(getStageFigureMaxHeight(210)).toBe(184);
    });

    it('steps the figure down to fit the short-window stage, to 1 device pixel if it must', () => {
        const maxHeight = getStageFigureMaxHeight(210);

        // A phone at 3x: 6 (260) and 5 (217) overflow, 4 (173) fits.
        expect(getStageFigureDevicePixels(3, maxHeight)).toBe(4);
        // A 1x monitor with the handle dragged down: 2 (260) overflows, 1 (130) fits.
        expect(getStageFigureDevicePixels(1, maxHeight)).toBe(1);
        expect(getStageFigureDevicePixels(2, maxHeight)).toBe(2);
    });
});
