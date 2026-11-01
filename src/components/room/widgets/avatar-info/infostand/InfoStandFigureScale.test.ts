import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, expect, it } from 'vitest';
import { getInfostandFigure, getInfostandZoom, INFOSTAND_LAPTOP_ZOOMS } from './InfoStandFigureScale';

const css = readFileSync(resolve(__dirname, '../../../../../css/theme/FlatInfoStand.css'), 'utf8');

describe('infostand figure scale', () => {
    it('mirrors the laptop zoom breakpoints of FlatInfoStand.css', () => {
        for (const { maxHeight, zoom } of INFOSTAND_LAPTOP_ZOOMS) {
            expect(css).toMatch(new RegExp(`@media \\(max-height: ${maxHeight}px\\) \\{\\s*\\.nitro-infostand\\.nitro-infostand--user \\{\\s*zoom: ${String(zoom).replace('0.', '\\.')};`));
        }

        expect(getInfostandZoom(551)).toBe(0.75);
        expect(getInfostandZoom(650)).toBe(0.85);
        expect(getInfostandZoom(768)).toBe(1);
    });

    it('takes a whole number of device pixels per sprite pixel on dpr x zoom', () => {
        // 150% screen in a 551px window: 2 x .75 would have been 1.5 device pixels.
        const laptop150 = getInfostandFigure(1.5, 0.75);
        expect(laptop150.pixels).toBe(2);
        expect(laptop150.scale * 1.5 * 0.75).toBeCloseTo(2);

        // 125% desktop: 2 device pixels, 1.6 CSS, 208px canvas.
        expect(getInfostandFigure(1.25, 1)).toEqual({ pixels: 2, scale: 1.6 });
        // 100% desktop: 2 device pixels per sprite pixel, as in the room (260px canvas).
        expect(getInfostandFigure(1, 1)).toEqual({ pixels: 2, scale: 2 });
        // 150% desktop: 3 device pixels are 260px, the same canvas as at 100%.
        expect(getInfostandFigure(1.5, 1)).toEqual({ pixels: 3, scale: 2 });
        // 175% desktop: 4 would be 297px; 3 fit.
        expect(getInfostandFigure(1.75, 1).pixels).toBe(3);
    });
});
