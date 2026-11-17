import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatalogItemGridWidgetView } from './CatalogItemGridWidgetView';

const catalogState = vi.hoisted(() => ({
    currentOffer: null as any,
    currentPage: { offers: [] as any[], pageId: 1 } as any
}));

vi.mock('../../../../../hooks', () => ({
    useCatalogActions: () => ({ selectCatalogOffer: vi.fn() }),
    useCatalogData: () => ({ currentOffer: catalogState.currentOffer, currentPage: catalogState.currentPage }),
    useCatalogUiState: () => ({ currentType: 'NORMAL', setCurrentPage: vi.fn() }),
    useInventoryFurni: () => ({ isVisible: false })
}));

const offer = (offerId: number, classId: number, name: string) =>
    ({
        offerId,
        localizationName: name,
        priceInCredits: 3,
        priceInActivityPoints: 0,
        clubLevel: 0,
        pricingModel: 'single',
        product: { productType: 's', productClassId: classId, productCount: 1, furnitureData: { className: name } }
    }) as any;

// Furnidata sells easter11_grasspatch and the 22 easter_c17_* furni under the same offer id.
const hedges = [offer(14617, 501, 'Siepe'), offer(14617, 502, 'Recinto'), offer(14617, 503, 'Pianta')];

describe('CatalogItemGridWidgetView with search results that share an offer id', () => {
    afterEach(() => {
        cleanup();
        catalogState.currentOffer = null;
    });

    it('marks only the furni that was picked as selected', () => {
        catalogState.currentPage = { offers: hedges, pageId: -1 };
        catalogState.currentOffer = hedges[1];

        render(<CatalogItemGridWidgetView columnCount={5} />);

        const selected = screen.getAllByRole('option').filter((tile) => tile.getAttribute('aria-selected') === 'true');

        expect(selected.map((tile) => tile.getAttribute('aria-label'))).toEqual(['Recinto']);
    });

    it('drops every search tile when another page takes the grid', () => {
        catalogState.currentPage = { offers: hedges, pageId: -1 };

        const { rerender } = render(<CatalogItemGridWidgetView columnCount={5} />);

        catalogState.currentPage = { offers: [offer(4370, 900, 'Diamante'), offer(4371, 901, 'Perla')], pageId: 12 };
        rerender(<CatalogItemGridWidgetView columnCount={5} />);

        expect(screen.getAllByRole('option').map((tile) => tile.getAttribute('aria-label'))).toEqual(['Diamante', 'Perla']);
    });
});
