import { afterEach, describe, expect, it } from 'vitest';
import { GetPreviewResolution } from './PreviewResolution';

const originalRatio = window.devicePixelRatio;

const withRatio = (ratio: number): number => {
    window.devicePixelRatio = ratio;

    return GetPreviewResolution();
};

describe('GetPreviewResolution', () => {
    afterEach(() => {
        window.devicePixelRatio = originalRatio;
    });

    it('draws at the device ratio on whole-number screens, capped at 3', () => {
        expect(withRatio(1)).toBe(1);
        expect(withRatio(2)).toBe(2);
        expect(withRatio(3)).toBe(3);
        expect(withRatio(4)).toBe(3);
    });

    it('rounds a laptop ratio down so sprite texels stay on a whole pixel grid', () => {
        expect(withRatio(1.25)).toBe(1);
        expect(withRatio(1.5)).toBe(1);
        expect(withRatio(2.5)).toBe(2);
    });

    it('falls back to 1 when the ratio is missing', () => {
        expect(withRatio(0)).toBe(1);
    });
});
