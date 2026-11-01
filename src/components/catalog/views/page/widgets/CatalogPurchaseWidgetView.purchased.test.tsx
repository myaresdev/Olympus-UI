import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogPurchaseWidgetView } from './CatalogPurchaseWidgetView';

const mocks = vi.hoisted(() => ({
    uiHandlers: new Map<string, (event: unknown) => void>(),
    sendMessageComposer: vi.fn(),
    skipConfirmation: true,
    // Stable references: the widget resets its purchase state whenever the offer identity changes.
    offer: {
        offerId: 7,
        clubLevel: 0,
        giftable: false,
        isLazy: false,
        isRentOffer: false,
        page: { pageId: 3 },
        pricingModel: 'single',
        priceInCredits: 2,
        priceInActivityPoints: 0,
        product: { productType: 's', isUniqueLimitedItem: false }
    },
    purchaseOptions: { quantity: 1, extraData: '', extraParamRequired: false },
    setPurchaseOptions: vi.fn()
}));

vi.mock('../../../../../api', async () => {
    const { CatalogPurchaseState } = await import('../../../../../api/catalog/CatalogPurchaseState');

    return {
        BuilderFurniPlaceableStatus: { OKAY: 0 },
        CatalogPurchaseState,
        CatalogType: { NORMAL: 'NORMAL', BUILDER: 'BUILDERS_CLUB' },
        DispatchUiEvent: vi.fn(),
        GetClubMemberLevel: () => 0,
        GetConfigurationValue: vi.fn(() => false),
        LocalizeText: (key: string) => key,
        NotificationBubbleType: { INFO: 'info' },
        Offer: { PRICING_MODEL_SINGLE: 'single' },
        OpenUrl: vi.fn(),
        ProductTypeEnum: { FLOOR: 's', WALL: 'i' },
        SendMessageComposer: mocks.sendMessageComposer
    };
});

vi.mock('../../../../../api/catalog/CatalogBundleDiscount', () => ({ getCatalogBundlePrice: () => ({ price: 2, freeItemCount: 0 }) }));
vi.mock('../../../../../common', () => ({
    LayoutLoadingSpinnerView: () => <span>spinner</span>,
    Text: ({ children }: { children?: unknown }) => <span>{children as string}</span>
}));
vi.mock('../../CatalogPurchaseConfirmView', () => ({ CatalogPurchaseConfirmView: () => null }));
vi.mock('./CatalogClubUpgradeButton', () => ({ CatalogClubUpgradeButton: () => null }));
vi.mock('./catalogPurchase.helpers', () => ({ canPurchaseCatalogOffer: () => true }));

vi.mock('../../../../../hooks', () => ({
    useCatalogActions: () => ({ requestOfferToMover: vi.fn(), getBuilderFurniPlaceableStatus: null, getNodesByOfferId: null, resetPlacedOfferData: vi.fn() }),
    useCatalogBundleDiscountRuleset: () => ({ data: null }),
    useCatalogData: () => ({ currentOffer: mocks.offer, currentPage: null }),
    useCatalogSkipPurchaseConfirmation: () => [mocks.skipConfirmation],
    useCatalogUiState: () => ({
        currentType: 'NORMAL',
        giftReceiver: null,
        purchaseOptions: mocks.purchaseOptions,
        setPurchaseOptions: mocks.setPurchaseOptions,
        setCatalogPlaceMultipleObjects: vi.fn()
    }),
    useMessageEvent: () => undefined,
    useNotification: () => ({ showConfirm: vi.fn(), showSingleBubble: vi.fn(), simpleAlert: vi.fn() }),
    usePurse: () => ({ getCurrencyAmount: () => 1000 }),
    useUiEvent: (type: string, handler: (event: unknown) => void) => {
        mocks.uiHandlers.set(type, handler);
    }
}));

const buyButton = (container: HTMLElement) => container.querySelector<HTMLButtonElement>('.nitro-catalog-standard-buy-button');

const purchaseSucceeds = () => act(() => mocks.uiHandlers.get('CPE_PURCHASE_SUCCESS')?.({ type: 'CPE_PURCHASE_SUCCESS' }));

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    mocks.uiHandlers.clear();
    mocks.sendMessageComposer.mockClear();
});

beforeEach(() => {
    vi.useFakeTimers();
});

describe('catalog purchase button after a successful purchase', () => {
    it('shows the purchased beat and swallows the extra clicks before going back to buy', () => {
        const { container } = render(<CatalogPurchaseWidgetView noGiftOption />);

        fireEvent.click(buyButton(container));
        expect(mocks.sendMessageComposer).toHaveBeenCalledTimes(1);

        purchaseSucceeds();

        const purchased = buyButton(container);
        expect(purchased.disabled).toBe(true);
        expect(purchased.className).toContain('is-purchased');
        expect(purchased.textContent).toContain('catalog.purchase.done');

        fireEvent.click(purchased);
        fireEvent.click(purchased);
        expect(mocks.sendMessageComposer).toHaveBeenCalledTimes(1);

        act(() => {
            vi.advanceTimersByTime(1500);
        });

        const ready = buyButton(container);
        expect(ready.disabled).toBe(false);
        expect(ready.className).not.toContain('is-purchased');

        fireEvent.click(ready);
        expect(mocks.sendMessageComposer).toHaveBeenCalledTimes(2);
    });
});
