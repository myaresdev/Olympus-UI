import { describe, expect, it } from 'vitest';
import { coverSourceRect } from './roomThumbnailCanvas';

describe('coverSourceRect', () => {
    it('keeps the full width of a square shot in a landscape box and crops the height', () => {
        expect(coverSourceRect(220, 220, 142, 89)).toEqual({ sx: 0, sy: (220 - (220 * 89) / 142) / 2, sw: 220, sh: (220 * 89) / 142 });
    });

    it('crops the width when the box is taller than the shot', () => {
        expect(coverSourceRect(220, 220, 100, 200)).toEqual({ sx: 55, sy: 0, sw: 110, sh: 220 });
    });

    it('uses the whole image when the box has the same aspect ratio', () => {
        expect(coverSourceRect(220, 220, 440, 440)).toEqual({ sx: 0, sy: 0, sw: 220, sh: 220 });
    });

    it('falls back to the whole image on degenerate sizes', () => {
        expect(coverSourceRect(220, 220, 0, 89)).toEqual({ sx: 0, sy: 0, sw: 220, sh: 220 });
    });
});
