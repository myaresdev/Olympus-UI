import { describe, expect, it } from 'vitest';
import { topOffsetThatFits } from './DraggableWindow';

describe('topOffsetThatFits', () => {
    it('keeps the preferred top when the window fits below it', () => {
        expect(topOffsetThatFits(58, 671, 1080)).toBe(58);
    });

    it('slides the window up just enough to keep its bottom in the viewport', () => {
        expect(topOffsetThatFits(58, 671, 700)).toBe(29);
    });

    it('stops at the top edge when the window is taller than the viewport', () => {
        expect(topOffsetThatFits(58, 671, 560)).toBe(0);
    });
});
