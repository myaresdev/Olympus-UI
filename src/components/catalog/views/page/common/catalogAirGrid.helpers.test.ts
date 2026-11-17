import { describe, expect, it } from 'vitest';
import { CatalogType } from '../../../../../api';
import { getAirCatalogOfferDimensions, isAirBaseCatalogOffer } from './catalogAirGrid.helpers';

const offer = (priceInCredits: number, isLazy = false) => ({ priceInCredits, priceInActivityPoints: 0, isLazy }) as any;

describe('AIR catalog tile size', () => {
    it('gives a free offer the small base tile and a priced one the tall tile', () => {
        expect(getAirCatalogOfferDimensions(offer(0), CatalogType.NORMAL)).toEqual({ width: 36, height: 36 });
        expect(getAirCatalogOfferDimensions(offer(3), CatalogType.NORMAL)).toEqual({ width: 53, height: 74 });
    });

    it('sizes a search result the server has not priced yet like the furni on its catalog page', () => {
        expect(isAirBaseCatalogOffer(offer(0, true), CatalogType.NORMAL)).toBe(false);
        expect(getAirCatalogOfferDimensions(offer(0, true), CatalogType.NORMAL)).toEqual({ width: 53, height: 74 });
    });

    it('keeps every Builders Club tile on the base template', () => {
        expect(isAirBaseCatalogOffer(offer(0, true), CatalogType.BUILDER)).toBe(true);
    });
});
