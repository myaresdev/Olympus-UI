import { describe, expect, it } from 'vitest';
import { pixelArtPlan, sharpRasterCssSize, sharpRasterPlan, sharpRasterTiles, spriteBaseFactor } from './sharpRaster';

describe('sharpRasterPlan', () => {
    it('area-samples a fractional upscale at the exact device size', () => {
        // Own avatar at 145% on a stage scaled 1.11: 90x130 sprite, 1.61 device px per pixel.
        expect(sharpRasterPlan(90, 130, 1.45 * 1.11)).toEqual({ width: 145, height: 209, halvings: 3, smooth: false });
    });

    it('keeps whole factors on plain nearest neighbour', () => {
        expect(sharpRasterPlan(90, 130, 2)).toEqual({ width: 180, height: 260, halvings: 0, smooth: false });
        expect(sharpRasterPlan(145, 197, 1)).toEqual({ width: 145, height: 197, halvings: 0, smooth: false });
    });

    it('lets the browser filter a shrink', () => {
        expect(sharpRasterPlan(1254, 1254, 0.85 * 1.11)).toEqual({ width: 1183, height: 1183, halvings: 0, smooth: true });
    });

    it('oversamples large artwork as much as a small sprite', () => {
        // The 1120x960 piazza at 100% on a stage scaled 1.11: capped at 2x by its size, its
        // pixels came out 1 or 2 device pixels wide and every line zigzagged.
        expect(sharpRasterPlan(1120, 960, 1.11)).toEqual({ width: 1243, height: 1066, halvings: 3, smooth: false });
        expect(sharpRasterPlan(1254, 1254, 1.5).halvings).toBe(3);
    });

    it('oversamples less once a sprite pixel spans several device pixels', () => {
        // The same piazza filling a phone held upright at dpr 2.625, then a 4K screen.
        expect(sharpRasterPlan(1120, 960, 1.113 * 2.625)).toEqual({ width: 3272, height: 2805, halvings: 2, smooth: false });
        expect(sharpRasterPlan(1120, 960, 4.5).halvings).toBe(1);
    });

    it('rejects an unmeasured source', () => {
        expect(sharpRasterPlan(0, 130, 1.4)).toBeNull();
        expect(sharpRasterPlan(90, 130, Number.NaN)).toBeNull();
    });
});

describe('sharpRasterTiles', () => {
    it('covers the raster exactly once with tiles whose work canvas stays bounded', () => {
        const plan = sharpRasterPlan(1120, 960, 1.11);
        const tiles = sharpRasterTiles(plan);
        const covered = new Uint8Array(plan.width * plan.height);

        for (const tile of tiles) {
            expect(tile.width << plan.halvings).toBeLessThanOrEqual(2048);
            expect(tile.height << plan.halvings).toBeLessThanOrEqual(2048);

            for (let y = tile.top; y < tile.top + tile.height; y++) covered.fill(covered[(y * plan.width) + tile.left] + 1, (y * plan.width) + tile.left, (y * plan.width) + tile.left + tile.width);
        }

        expect(tiles).toHaveLength(25);
        expect(covered.every((count) => count === 1)).toBe(true);
    });

    it('draws a plan without oversampling in one piece', () => {
        expect(sharpRasterTiles(sharpRasterPlan(1120, 960, 1))).toEqual([{ left: 0, top: 0, width: 1120, height: 960 }]);
    });
});

describe('sharpRasterCssSize', () => {
    it('sizes the element so the ancestors map one raster pixel to one device pixel', () => {
        const deviceFactor = 1.45 * 1.11 * 1.25;
        const plan = sharpRasterPlan(90, 130, deviceFactor);
        const css = sharpRasterCssSize(plan, 1.45, deviceFactor);

        expect(css.width * 1.11 * 1.25).toBeCloseTo(plan.width, 10);
        expect(css.height * 1.11 * 1.25).toBeCloseTo(plan.height, 10);
        expect(css.width).toBeCloseTo(90 * 1.45, 0);
    });
});

describe('pixelArtPlan', () => {
    it('follows the editor scale gradually, at the exact device size', () => {
        // Own avatar at 125% and 135% on 1916x913 (stage 1.11), Hall of Fame at 120%.
        expect(pixelArtPlan(90, 130, 1.25 * 1.11)).toEqual({ width: 125, height: 180, halvings: 0, smooth: false });
        expect(pixelArtPlan(90, 130, 1.35 * 1.11)).toEqual({ width: 135, height: 195, halvings: 0, smooth: false });
        expect(pixelArtPlan(90, 130, 1.2)).toEqual({ width: 108, height: 156, halvings: 0, smooth: false });
    });

    it('never blends: nearest neighbour on every factor, shrinks included', () => {
        expect(pixelArtPlan(90, 130, 2)).toEqual({ width: 180, height: 260, halvings: 0, smooth: false });
        expect(pixelArtPlan(90, 130, 0.9)).toEqual({ width: 81, height: 117, halvings: 0, smooth: false });
        expect(pixelArtPlan(90, 130, Number.NaN)).toBeNull();
    });
});

describe('spriteBaseFactor', () => {
    it('rounds the stage device scale to whole device pixels per sprite pixel', () => {
        // 1916x913 at dpr 1 (1.11), 1092x614 at dpr 1.25 (0.93), a 4K screen at dpr 1.5 (2.7).
        expect(spriteBaseFactor(1.11)).toBe(1);
        expect(spriteBaseFactor(0.934)).toBe(1);
        expect(spriteBaseFactor(2.7)).toBe(3);
    });

    it('never goes below one device pixel', () => {
        expect(spriteBaseFactor(0.4)).toBe(1);
        expect(spriteBaseFactor(Number.NaN)).toBe(1);
    });

    it('draws exact squares at 100% and 200%', () => {
        expect(pixelArtPlan(90, 130, spriteBaseFactor(1.11) * 1)).toEqual({ width: 90, height: 130, halvings: 0, smooth: false });
        expect(pixelArtPlan(90, 130, spriteBaseFactor(1.11) * 2)).toEqual({ width: 180, height: 260, halvings: 0, smooth: false });
    });
});
