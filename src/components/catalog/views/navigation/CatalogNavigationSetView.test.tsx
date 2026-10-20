import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CatalogNavigationSetView } from './CatalogNavigationSetView';

vi.mock('../catalog-icon/CatalogIconView', () => ({ CatalogIconView: () => null }));

const runtime = { activateNode: vi.fn(), adminMode: false, createSubpage: vi.fn(), deletePage: vi.fn(), reorderPage: vi.fn() } as any;

const leaf = (pageId: number, pageName: string) =>
    ({
        pageId,
        pageName,
        localization: pageName,
        iconId: 0,
        isActive: false,
        isBranch: false,
        isOpen: false,
        isVisible: true,
        depth: 1,
        children: []
    }) as any;

const labels = (container: HTMLElement) => [...container.querySelectorAll('.nitro-catalog-navigation-label')].map((el) => el.textContent);

describe('catalog navigation set view', () => {
    it('does not leak disabled pages (pageId -1) into another section', () => {
        const furni = { children: [leaf(12, 'credit_furni'), leaf(-1, 'room_bundles'), leaf(-1, 'wired')] } as any;
        const clothing = { children: [leaf(200, 'outfits'), leaf(-1, 'pet_equipment')] } as any;

        const { container, rerender } = render(<CatalogNavigationSetView node={furni} runtime={runtime} />);

        expect(labels(container)).toEqual(['credit_furni', 'room_bundles', 'wired']);

        rerender(<CatalogNavigationSetView node={clothing} runtime={runtime} />);

        expect(labels(container)).toEqual(['outfits', 'pet_equipment']);
    });
});
