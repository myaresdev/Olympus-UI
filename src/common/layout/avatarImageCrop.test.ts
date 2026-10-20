import { describe, expect, it } from 'vitest';
import { AIR_ME_MENU_FACE, findOpaqueBounds, fitBoundsIntoSquare, inscribedHeadPadding, scaledAirMeMenuFaceCrop } from './avatarImageCrop';

describe('findOpaqueBounds', () => {
    it('returns the tight rectangle containing non-transparent pixels', () => {
        const pixels = new Uint8ClampedArray(4 * 4 * 4);
        const setAlpha = (x: number, y: number) => {
            pixels[(y * 4 + x) * 4 + 3] = 255;
        };
        setAlpha(1, 1);
        setAlpha(2, 1);
        setAlpha(2, 3);

        expect(findOpaqueBounds(pixels, 4, 4)).toEqual({ x: 1, y: 1, width: 2, height: 3 });
    });

    it('returns the full image when every pixel is transparent', () => {
        expect(findOpaqueBounds(new Uint8ClampedArray(3 * 2 * 4), 3, 2)).toEqual({ x: 0, y: 0, width: 3, height: 2 });
    });
});

describe('fitBoundsIntoSquare', () => {
    it('centers the cropped head in a 22px thumbnail without browser-side scaling', () => {
        expect(fitBoundsIntoSquare({ x: 0, y: 0, width: 40, height: 20 }, 22, 1)).toEqual({ x: 1, y: 6, width: 20, height: 10 });
    });

    it('never stretches a head that already fits the square', () => {
        expect(fitBoundsIntoSquare({ x: 0, y: 0, width: 28, height: 30 }, 40, 0)).toEqual({ x: 6, y: 5, width: 28, height: 30 });
    });
});

describe('inscribedHeadPadding', () => {
    it('leaves the square inscribed in the round thumbnail so the hair is not cut', () => {
        expect(inscribedHeadPadding(32)).toBe(4);
        expect(inscribedHeadPadding(36)).toBe(5);
        expect(inscribedHeadPadding(40)).toBe(5);
        // Rounded down so a ~30px head stays at its own size in a 40px circle: the square
        // corners then poke out of the circle by about a pixel, where hair has none.
        for (const size of [32, 36, 40]) {
            const side = size - 2 * inscribedHeadPadding(size);
            expect((side * Math.SQRT2 - size) / 2).toBeLessThanOrEqual(1.5);
        }
    });
});

describe('AIR me-menu face crop', () => {
    it('frames head and shoulders on the 90x130 scale-h canvas', () => {
        expect(scaledAirMeMenuFaceCrop(90, 130)).toEqual({ sx: 23, sy: 32, sw: 46, sh: 46 });
    });

    it('defaults to a 2x bake, the factor of a 1:1 display, so the face lands 1:1 on the 92px sphere', () => {
        expect(AIR_ME_MENU_FACE.pixelScale).toBe(2);
        expect(AIR_ME_MENU_FACE.size * AIR_ME_MENU_FACE.pixelScale).toBe(92);
    });

    it('scales the same window when the raster is doubled', () => {
        expect(scaledAirMeMenuFaceCrop(180, 260)).toEqual({ sx: 46, sy: 64, sw: 92, sh: 92 });
    });
});
