import { describe, expect, it } from 'vitest';
import { getScrollTopRevealingTile, shouldVirtualizeCatalogOffers } from './catalogGridPerformance.helpers';

describe('catalog grid performance policy', () => {
    it('virtualizes the large pages that exist in the live catalog', () => {
        expect(shouldVirtualizeCatalogOffers(240, false)).toBe(true);
        expect(shouldVirtualizeCatalogOffers(101, false)).toBe(true);
        expect(shouldVirtualizeCatalogOffers(90, false)).toBe(false);
    });

    it('keeps the complete grid mounted while Catalog Studio reorder is active', () => {
        expect(shouldVirtualizeCatalogOffers(240, true)).toBe(false);
    });
});

describe('bringing the selected tile into view', () => {
    const viewport = { top: 100, bottom: 300 };

    it('scrolls down just enough for a tile below the fold', () => {
        expect(getScrollTopRevealingTile(0, viewport, { top: 520, bottom: 600 })).toBe(300);
    });

    it('scrolls up just enough for a tile above the viewport', () => {
        expect(getScrollTopRevealingTile(400, viewport, { top: 20, bottom: 100 })).toBe(320);
    });

    it('leaves the scroll alone for a tile already in view, as when it was clicked', () => {
        expect(getScrollTopRevealingTile(140, viewport, { top: 180, bottom: 260 })).toBe(140);
    });
});
