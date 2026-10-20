import { describe, expect, it } from 'vitest';
import { isCloseSwipe, isOpenSwipe, isScrolledContent } from './mobileSheetSwipe';

describe('mobile sheet swipes', () => {
    it('opens on a clear pull up of the handle', () => {
        expect(isOpenSwipe({ x: 0, y: 700 }, { x: 0, y: 660 })).toBe(true);
        expect(isOpenSwipe({ x: 0, y: 700 }, { x: 0, y: 690 })).toBe(false);
    });

    it('closes on a mostly vertical pull down from unscrolled content', () => {
        expect(isCloseSwipe({ x: 100, y: 300, scrolled: false }, { x: 110, y: 380 })).toBe(true);
    });

    it('ignores a sideways scroll that drifts down, as on a landscape phone', () => {
        expect(isCloseSwipe({ x: 100, y: 300, scrolled: false }, { x: 300, y: 370 })).toBe(false);
    });

    it('ignores scrolling back up through content that was scrolled down', () => {
        expect(isCloseSwipe({ x: 100, y: 300, scrolled: true }, { x: 100, y: 420 })).toBe(false);
    });

    it('reads whether the touch began in a scrolled-down body', () => {
        const body = document.createElement('div');
        const child = document.createElement('button');

        body.className = 'mobile-sheet__body';
        body.appendChild(child);
        document.body.appendChild(body);
        Object.defineProperty(body, 'scrollTop', { value: 40, configurable: true });

        expect(isScrolledContent(child)).toBe(true);
        Object.defineProperty(body, 'scrollTop', { value: 0, configurable: true });
        expect(isScrolledContent(child)).toBe(false);
        expect(isScrolledContent(null)).toBe(false);

        body.remove();
    });
});
