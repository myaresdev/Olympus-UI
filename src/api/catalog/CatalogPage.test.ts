import { describe, expect, it } from 'vitest';
import { CatalogPage } from './CatalogPage';

describe('CatalogPage', () => {
    it('claims the offers it is built with', () => {
        const offer = { page: null } as any;
        const page = new CatalogPage(12, 'default_3x3', null, [offer], false);

        expect(offer.page).toBe(page);
    });

    it('leaves an offer of another page on that page, so a purchase from the search names it', () => {
        const credits = new CatalogPage(12, 'default_3x3', null, [], false);
        const offer = { page: credits } as any;

        new CatalogPage(-1, 'default_3x3', null, [offer], false);

        expect(offer.page.pageId).toBe(12);
    });
});
