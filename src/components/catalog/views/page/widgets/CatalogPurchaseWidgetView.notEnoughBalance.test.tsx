import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogPurchaseWidgetView } from './CatalogPurchaseWidgetView';

vi.mock('@olympus/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GetLocalizationManager: () => ({ hasValue: () => false }),
    NotEnoughBalanceMessageEvent: class NotEnoughBalanceMessageEvent {}
}));

const mocks = vi.hoisted(() => ({
    uiHandlers: new Map<string, (event: unknown) => void>(),
    messageHandlers: new Map<string, (event: unknown) => void>(),
    showConfirm: vi.fn(),
    simpleAlert: vi.fn(),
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
    useMessageEvent: (eventType: { name: string }, handler: (event: unknown) => void) => {
        mocks.messageHandlers.set(eventType.name, handler);
    },
    useNotification: () => ({ showConfirm: mocks.showConfirm, showSingleBubble: vi.fn(), simpleAlert: mocks.simpleAlert }),
    usePurse: () => ({ getCurrencyAmount: () => 1000 }),
    useUiEvent: (type: string, handler: (event: unknown) => void) => {
        mocks.uiHandlers.set(type, handler);
    }
}));

const buyButton = (container: HTMLElement) => container.querySelector<HTMLButtonElement>('.nitro-catalog-standard-buy-button');

const notEnough = (notEnoughCredits: boolean, notEnoughActivityPoints: boolean, activityPointType: number) => ({
    getParser: () => ({ activityPointType, notEnoughActivityPoints, notEnoughCredits })
});

const serverRefuses = (event: ReturnType<typeof notEnough>) => act(() => mocks.messageHandlers.get('NotEnoughBalanceMessageEvent')?.(event));

afterEach(() => {
    cleanup();
    mocks.uiHandlers.clear();
    mocks.messageHandlers.clear();
    mocks.sendMessageComposer.mockClear();
    mocks.showConfirm.mockClear();
    mocks.simpleAlert.mockClear();
});

describe('a balance the server finds short (AIR NotEnoughBalanceMessageEvent)', () => {
    it('ends the purchase and offers the shop when credits are short', () => {
        const { container } = render(<CatalogPurchaseWidgetView noGiftOption />);

        fireEvent.click(buyButton(container));
        expect(mocks.sendMessageComposer).toHaveBeenCalledTimes(1);

        serverRefuses(notEnough(true, false, 0));

        expect(mocks.showConfirm).toHaveBeenCalledWith(
            'catalog.alert.notenough.credits.description',
            expect.any(Function),
            expect.any(Function),
            null,
            null,
            'catalog.alert.notenough.title'
        );
        expect(buyButton(container).disabled).toBe(false);

        fireEvent.click(buyButton(container));
        expect(mocks.sendMessageComposer).toHaveBeenCalledTimes(2);
    });

    it('names the short currency when activity points are short', () => {
        const { container } = render(<CatalogPurchaseWidgetView noGiftOption />);

        fireEvent.click(buyButton(container));
        serverRefuses(notEnough(false, true, 5));

        expect(mocks.simpleAlert).toHaveBeenCalledWith(
            'catalog.alert.notenough.activitypoints.title.5',
            null,
            null,
            null,
            'catalog.alert.notenough.activitypoints.title.5'
        );
    });

    it('ignores a short balance for a purchase this widget did not send', () => {
        render(<CatalogPurchaseWidgetView noGiftOption />);

        serverRefuses(notEnough(true, false, 0));

        expect(mocks.showConfirm).not.toHaveBeenCalled();
        expect(mocks.simpleAlert).not.toHaveBeenCalled();
    });
});
