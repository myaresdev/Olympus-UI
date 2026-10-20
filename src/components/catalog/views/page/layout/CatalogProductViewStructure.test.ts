import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const readSource = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), 'utf8');

describe('standard catalog product view structure', () => {
    it('keeps the 360px product canvas intact and overlays product copy on it', () => {
        const layoutSource = readSource('src/components/catalog/views/page/layout/CatalogLayoutDefaultView.tsx');
        const experienceCss = readSource('src/css/catalog/CatalogExperience.css');

        expect(layoutSource).not.toContain('nitro-catalog-offer-info');
        expect(layoutSource).toMatch(/nitro-catalog-offer-preview[\s\S]*CatalogProductDetailsView/);
        expect(layoutSource).toMatch(/nitro-catalog-preview-limited[\s\S]*CatalogLimitedItemWidgetView/);
        expect(experienceCss).not.toContain('238px');
        expect(experienceCss).toContain('.nitro-catalog-preview-details');
        expect(experienceCss).toMatch(
            /nitro-catalog-offer-preview:not\(\.is-badge\)[\s\S]*nitro-catalog-product-details-description[\s\S]*color:\s*#fff\s*!important/
        );
        expect(experienceCss).toMatch(/nitro-catalog-grid-shell\s*\{[\s\S]*bottom: 60px/);
        expect(experienceCss).toMatch(/nitro-catalog-price-row\s*\{[\s\S]*bottom: 30px/);
        expect(experienceCss).toMatch(/nitro-catalog-purchase-row\s*\{[\s\S]*bottom: 0/);
    });

    it('gives the trophy page the same stage and purchase row as the standard one', () => {
        const layoutSource = readSource('src/components/catalog/views/page/layout/CatalogLayoutTrophiesView.tsx');
        const catalogCss = readSource('src/css/catalog/CatalogView.css');

        expect(layoutSource).toContain('nitro-catalog-default-layout nitro-catalog-trophy-layout');
        expect(layoutSource).toMatch(/nitro-catalog-offer-preview[\s\S]*CatalogProductDetailsView/);
        expect(layoutSource).toMatch(/nitro-catalog-purchase-row[\s\S]*CatalogPurchaseWidgetView/);
        // A white card with a yellow border, and a 120px slice of preview beside
        // it, are what the stage replaces.
        expect(layoutSource).not.toContain('nitro-catalog-trophy-card');
        expect(catalogCss).not.toContain('.nitro-catalog-trophy-card');
    });
});
