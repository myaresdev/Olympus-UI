import { CreateLinkEvent, GetLocalizationManager, NotEnoughBalanceMessageEvent, PurchaseFromCatalogComposer } from '@olympus/renderer';
import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaCheck, FaGift, FaShoppingCart } from 'react-icons/fa';
import {
    BuilderFurniPlaceableStatus,
    CatalogPurchaseState,
    CatalogType,
    DispatchUiEvent,
    GetClubMemberLevel,
    GetConfigurationValue,
    LocalizeText,
    NotificationBubbleType,
    Offer,
    OpenUrl,
    ProductTypeEnum,
    SendMessageComposer
} from '../../../../../api';
import { getCatalogBundlePrice } from '../../../../../api/catalog/CatalogBundleDiscount';
import { LayoutLoadingSpinnerView, Text } from '../../../../../common';
import {
    CatalogEvent,
    CatalogInitGiftEvent,
    CatalogPurchasedEvent,
    CatalogPurchaseFailureEvent,
    CatalogPurchaseNotAllowedEvent,
    CatalogPurchaseSoldOutEvent
} from '../../../../../events';
import {
    useCatalogActions,
    useCatalogBundleDiscountRuleset,
    useCatalogData,
    useCatalogSkipPurchaseConfirmation,
    useCatalogUiState,
    useMessageEvent,
    useNotification,
    usePurse,
    useUiEvent
} from '../../../../../hooks';
import { CatalogPurchaseConfirmView } from '../../CatalogPurchaseConfirmView';
import { CatalogClubUpgradeButton } from './CatalogClubUpgradeButton';
import { canPurchaseCatalogOffer } from './catalogPurchase.helpers';

const PURCHASED_FEEDBACK_MS = 1500;

interface CatalogPurchaseWidgetViewProps {
    noGiftOption?: boolean;
    purchaseCallback?: () => void;
}

export const CatalogPurchaseWidgetView: FC<CatalogPurchaseWidgetViewProps> = (props) => {
    const { noGiftOption = false, purchaseCallback = null } = props;
    const [builderPlaceableRefreshTick, setBuilderPlaceableRefreshTick] = useState(0);
    const [purchaseWillBeGift, setPurchaseWillBeGift] = useState(false);
    const [purchaseState, setPurchaseState] = useState(CatalogPurchaseState.NONE);
    const purchasePendingRef = useRef(false);
    const ownsPurchaseOutcomeRef = useRef(false);
    const confirmationOpenRef = useRef(false);
    const purchaseGuardTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);
    const [catalogSkipPurchaseConfirmation] = useCatalogSkipPurchaseConfirmation();
    const { data: bundleDiscountRuleset = null } = useCatalogBundleDiscountRuleset();
    const { currentOffer = null, currentPage = null } = useCatalogData();
    const {
        currentType = CatalogType.NORMAL,
        giftReceiver = null,
        purchaseOptions = null,
        setPurchaseOptions = null,
        setCatalogPlaceMultipleObjects = null
    } = useCatalogUiState();
    const { requestOfferToMover = null, getBuilderFurniPlaceableStatus = null, getNodesByOfferId = null, resetPlacedOfferData = null } = useCatalogActions();
    const { getCurrencyAmount = null } = usePurse();
    const { showConfirm = null, showSingleBubble = null, simpleAlert = null } = useNotification();

    const resetPurchaseGuard = useCallback(() => {
        purchasePendingRef.current = false;
        ownsPurchaseOutcomeRef.current = false;
        confirmationOpenRef.current = false;

        if (purchaseGuardTimeoutRef.current) clearTimeout(purchaseGuardTimeoutRef.current);

        purchaseGuardTimeoutRef.current = null;
    }, []);

    const alertNotEnoughCredits = useCallback(() => {
        const description = LocalizeText('catalog.alert.notenough.credits.description');
        const title = LocalizeText('catalog.alert.notenough.title');

        if (showConfirm) {
            const settle = () => resetPlacedOfferData?.();

            showConfirm(
                description,
                () => {
                    settle();

                    const shopUrl = GetConfigurationValue<string>('web.shop.relativeUrl', '');

                    if (shopUrl) OpenUrl(shopUrl);
                },
                settle,
                null,
                null,
                title
            );
        } else {
            simpleAlert?.(description, null, null, null, title);
        }
    }, [resetPlacedOfferData, showConfirm, simpleAlert]);

    const alertNotEnoughActivityPoints = useCallback(
        (activityPointType: number) => {
            const currencyLocalization = GetConfigurationValue<string>(`activitypoint.name.${activityPointType}`, activityPointType === 0 ? 'tooltip.duckets' : '');

            if (currencyLocalization) {
                const currencyName = LocalizeText(currencyLocalization);
                const description = LocalizeText('catalog.alert.notenough.activitypoints.description', ['currencyname'], [currencyName]);
                const title = LocalizeText('catalog.alert.notenough.activitypoints.title', ['currencyname'], [currencyName]);

                if (activityPointType === 0 && showConfirm) {
                    const settle = () => resetPlacedOfferData?.();

                    showConfirm(
                        description,
                        () => {
                            settle();

                            const ducketsUrl = GetConfigurationValue<string>('link.format.duckets', '');

                            if (ducketsUrl) OpenUrl(ducketsUrl);
                        },
                        settle,
                        null,
                        null,
                        title
                    );
                } else {
                    simpleAlert?.(description, null, null, null, title);
                }
            } else {
                // No configured currency name: the typed texts already name the currency, the generic one would leave %currencyname% in place.
                const typedTitle = LocalizeText(`catalog.alert.notenough.activitypoints.title.${activityPointType}`);
                const typedDescriptionKey = `catalog.alert.notenough.activitypoints.description.${activityPointType}`;

                simpleAlert?.(
                    GetLocalizationManager().hasValue(typedDescriptionKey) ? LocalizeText(typedDescriptionKey) : typedTitle,
                    null,
                    null,
                    null,
                    typedTitle
                );
            }
        },
        [resetPlacedOfferData, showConfirm, simpleAlert]
    );

    const showInsufficientBalanceAlert = useCallback(() => {
        if (!currentOffer || !purchaseOptions || !getCurrencyAmount) return false;

        const quantity = purchaseOptions.quantity;
        const creditPrice = getCatalogBundlePrice(currentOffer.priceInCredits, quantity, currentOffer.bundlePurchaseAllowed, bundleDiscountRuleset).price;
        const activityPointPrice = getCatalogBundlePrice(
            currentOffer.priceInActivityPoints,
            quantity,
            currentOffer.bundlePurchaseAllowed,
            bundleDiscountRuleset
        ).price;

        if (creditPrice > getCurrencyAmount(-1)) {
            alertNotEnoughCredits();

            return true;
        }

        if (activityPointPrice > getCurrencyAmount(currentOffer.activityPointType)) {
            alertNotEnoughActivityPoints(currentOffer.activityPointType);

            return true;
        }

        return false;
    }, [alertNotEnoughActivityPoints, alertNotEnoughCredits, bundleDiscountRuleset, currentOffer, getCurrencyAmount, purchaseOptions]);

    const onCatalogEvent = useCallback(
        (event: CatalogEvent) => {
            if (!ownsPurchaseOutcomeRef.current) return;

            ownsPurchaseOutcomeRef.current = false;

            switch (event.type) {
                case CatalogPurchasedEvent.PURCHASE_SUCCESS:
                    if (purchaseGuardTimeoutRef.current) clearTimeout(purchaseGuardTimeoutRef.current);

                    confirmationOpenRef.current = false;
                    setPurchaseWillBeGift(false);
                    setPurchaseState(CatalogPurchaseState.PURCHASED);

                    // The pending flag stays up through the "purchased" beat so a double click cannot buy twice.
                    purchaseGuardTimeoutRef.current = setTimeout(() => {
                        resetPurchaseGuard();
                        setPurchaseState(CatalogPurchaseState.NONE);
                    }, PURCHASED_FEEDBACK_MS);
                    return;
                case CatalogPurchaseFailureEvent.PURCHASE_FAILED:
                    resetPurchaseGuard();
                    setPurchaseWillBeGift(false);
                    setPurchaseState(CatalogPurchaseState.FAILED);
                    return;
                case CatalogPurchaseNotAllowedEvent.NOT_ALLOWED:
                    resetPurchaseGuard();
                    setPurchaseWillBeGift(false);
                    setPurchaseState(CatalogPurchaseState.FAILED);
                    return;
                case CatalogPurchaseSoldOutEvent.SOLD_OUT:
                    resetPurchaseGuard();
                    setPurchaseWillBeGift(false);
                    setPurchaseState(CatalogPurchaseState.SOLD_OUT);
                    return;
            }
        },
        [resetPurchaseGuard]
    );

    // AIR NotEnoughBalanceMessageEvent: the server refused the purchase this widget sent because the balance changed
    // since the client checked it. The purchase ends and the player sees which currency is short.
    useMessageEvent<NotEnoughBalanceMessageEvent>(NotEnoughBalanceMessageEvent, (event) => {
        if (!purchasePendingRef.current || !ownsPurchaseOutcomeRef.current) return;

        const parser = event.getParser();

        resetPurchaseGuard();
        setPurchaseWillBeGift(false);
        setPurchaseState(CatalogPurchaseState.NONE);

        if (parser.notEnoughCredits) alertNotEnoughCredits();
        else if (parser.notEnoughActivityPoints) alertNotEnoughActivityPoints(parser.activityPointType);
    });

    useUiEvent(CatalogPurchasedEvent.PURCHASE_SUCCESS, onCatalogEvent);
    useUiEvent(CatalogPurchaseFailureEvent.PURCHASE_FAILED, onCatalogEvent);
    useUiEvent(CatalogPurchaseNotAllowedEvent.NOT_ALLOWED, onCatalogEvent);
    useUiEvent(CatalogPurchaseSoldOutEvent.SOLD_OUT, onCatalogEvent);

    const isLimitedSoldOut = useMemo(() => {
        if (!currentOffer) return false;

        if (purchaseOptions.extraParamRequired && (!purchaseOptions.extraData || !purchaseOptions.extraData.length)) return false;

        if (currentOffer.pricingModel === Offer.PRICING_MODEL_SINGLE) {
            const product = currentOffer.product;

            if (product && product.isUniqueLimitedItem) return !product.uniqueLimitedItemsLeft;
        }

        return false;
    }, [currentOffer, purchaseOptions]);

    const purchase = (isGift: boolean = false) => {
        if (!canPurchaseCatalogOffer(currentOffer) || purchasePendingRef.current) return;

        if (GetClubMemberLevel() < currentOffer.clubLevel) {
            CreateLinkEvent('habboUI/open/hccenter');

            return;
        }

        let pageId = currentOffer.page.pageId;

        if (pageId === -1 && getNodesByOfferId) {
            const nodes = getNodesByOfferId(currentOffer.offerId);
            if (nodes && nodes.length) pageId = nodes[0].pageId;
        }

        if (isGift) {
            confirmationOpenRef.current = false;
            setPurchaseWillBeGift(false);
            setPurchaseState(CatalogPurchaseState.NONE);
            DispatchUiEvent(new CatalogInitGiftEvent(pageId, currentOffer.offerId, purchaseOptions.extraData, giftReceiver ?? ''));

            return;
        }

        if (showInsufficientBalanceAlert()) {
            confirmationOpenRef.current = false;
            setPurchaseState(CatalogPurchaseState.NONE);

            return;
        }

        purchasePendingRef.current = true;
        ownsPurchaseOutcomeRef.current = true;
        setPurchaseState(CatalogPurchaseState.PURCHASE);

        purchaseGuardTimeoutRef.current = setTimeout(() => {
            resetPurchaseGuard();
            setPurchaseWillBeGift(false);
            setPurchaseState(CatalogPurchaseState.NONE);
        }, 10000);

        if (purchaseCallback) {
            purchaseCallback();

            return;
        }

        SendMessageComposer(new PurchaseFromCatalogComposer(pageId, currentOffer.offerId, purchaseOptions.extraData, purchaseOptions.quantity));
    };

    useEffect(() => {
        if (!currentOffer) return;

        resetPurchaseGuard();
        ownsPurchaseOutcomeRef.current = false;
        setPurchaseWillBeGift(false);
        setPurchaseState(CatalogPurchaseState.NONE);
    }, [currentOffer, resetPurchaseGuard, setPurchaseOptions]);

    useEffect(() => resetPurchaseGuard, [resetPurchaseGuard]);

    useEffect(() => {
        let timeout: ReturnType<typeof setTimeout> = null;

        if (purchaseState === CatalogPurchaseState.FAILED) {
            timeout = setTimeout(() => setPurchaseState(CatalogPurchaseState.NONE), 3000);
        }

        return () => {
            if (timeout) clearTimeout(timeout);
        };
    }, [purchaseState]);

    const isBuildersClubOffer = currentType === CatalogType.BUILDER;
    const isBuildersClubPlaceable =
        isBuildersClubOffer &&
        !!currentOffer &&
        !!currentOffer.product &&
        (currentOffer.product.productType === ProductTypeEnum.FLOOR || currentOffer.product.productType === ProductTypeEnum.WALL);
    const builderPlaceableStatus = useMemo(() => {
        if (!isBuildersClubPlaceable || !getBuilderFurniPlaceableStatus || !currentOffer) return BuilderFurniPlaceableStatus.OKAY;

        return getBuilderFurniPlaceableStatus(currentOffer);
    }, [currentOffer, getBuilderFurniPlaceableStatus, isBuildersClubPlaceable, builderPlaceableRefreshTick]);
    const buildersClubPlaceOneButtonStyle = useMemo(
        () => ({
            background: 'linear-gradient(180deg, #d89f2d 0%, #c68515 100%)',
            borderColor: '#d79d2e',
            color: '#ffffff'
        }),
        []
    );

    useEffect(() => {
        if (!isBuildersClubPlaceable) return;

        const interval = setInterval(() => setBuilderPlaceableRefreshTick((prevValue) => prevValue + 1), 500);

        return () => clearInterval(interval);
    }, [isBuildersClubPlaceable]);

    if (!currentOffer) return null;

    const isLimitedEditionOffer = !!(currentOffer.product && currentOffer.product.isUniqueLimitedItem);
    const isOfferUnavailable = !canPurchaseCatalogOffer(currentOffer);

    const PurchaseButton = () => {
        const standardButtonClassNames = ['nitro-catalog-standard-button'];
        const purchaseButtonClassNames = [...standardButtonClassNames, 'nitro-catalog-standard-buy-button'];

        if (isBuildersClubPlaceable) {
            const hasMissingExtraParam = purchaseOptions.extraParamRequired && (!purchaseOptions.extraData || !purchaseOptions.extraData.length);
            const isBlockedByVisitors = builderPlaceableStatus === BuilderFurniPlaceableStatus.VISITORS_IN_ROOM;
            const isDisabled =
                hasMissingExtraParam ||
                isBlockedByVisitors ||
                builderPlaceableStatus === BuilderFurniPlaceableStatus.MISSING_OFFER ||
                builderPlaceableStatus === BuilderFurniPlaceableStatus.NOT_IN_ROOM ||
                builderPlaceableStatus === BuilderFurniPlaceableStatus.NOT_ROOM_OWNER ||
                builderPlaceableStatus === BuilderFurniPlaceableStatus.NOT_GROUP_ADMIN;
            const startBuilderPlacement = (placeMultiple: boolean) => {
                if (builderPlaceableStatus === BuilderFurniPlaceableStatus.FURNI_LIMIT_REACHED) {
                    showSingleBubble(LocalizeText('room.error.max_furniture'), NotificationBubbleType.INFO);
                    return;
                }

                if (isDisabled) return;

                setCatalogPlaceMultipleObjects(placeMultiple);
                requestOfferToMover(currentOffer);
            };

            return (
                <div className="flex flex-col gap-1.5 items-start">
                    <div className="flex gap-1.5 flex-wrap">
                        <button type="button" className={standardButtonClassNames.join(' ')} disabled={isDisabled} onClick={() => startBuilderPlacement(true)}>
                            {LocalizeText('builder.placement_widget.place_many')}
                        </button>
                        <button
                            type="button"
                            className={standardButtonClassNames.join(' ')}
                            disabled={isDisabled}
                            onClick={() => startBuilderPlacement(false)}
                            style={buildersClubPlaceOneButtonStyle}
                        >
                            {LocalizeText('builder.placement_widget.place_one')}
                        </button>
                    </div>
                    {isBlockedByVisitors && (
                        <Text className="max-w-full" small variant="danger">
                            {LocalizeText('builder.placement_widget.error.visitors')}
                        </Text>
                    )}
                    {builderPlaceableStatus === BuilderFurniPlaceableStatus.NOT_GROUP_ADMIN && (
                        <Text className="max-w-full" small variant="danger">
                            {LocalizeText('builder.placement_widget.error.not_group_admin')}
                        </Text>
                    )}
                </div>
            );
        }

        if (isOfferUnavailable)
            return (
                <button type="button" className={purchaseButtonClassNames.join(' ')} disabled>
                    {currentOffer.isLazy ? LocalizeText('generic.loading') : LocalizeText('catalog.alert.not_available')}
                </button>
            );

        if (GetClubMemberLevel() < currentOffer.clubLevel) return <CatalogClubUpgradeButton />;

        if (isLimitedSoldOut)
            return (
                <button type="button" className={purchaseButtonClassNames.join(' ')} disabled>
                    {LocalizeText('catalog.alert.limited_edition_sold_out.title')}
                </button>
            );

        switch (purchaseState) {
            case CatalogPurchaseState.CONFIRM:
                return (
                    <button type="button" className={`${purchaseButtonClassNames.join(' ')} pointer-events-none`}>
                        {LocalizeText('catalog.purchase_confirmation.' + (currentOffer.isRentOffer ? 'rent' : 'buy'))}
                    </button>
                );
            case CatalogPurchaseState.PURCHASE:
                return (
                    <button type="button" className={purchaseButtonClassNames.join(' ')} disabled>
                        <LayoutLoadingSpinnerView />
                    </button>
                );
            case CatalogPurchaseState.FAILED:
                return (
                    <button type="button" className={purchaseButtonClassNames.join(' ')}>
                        {LocalizeText('generic.failed')}
                    </button>
                );
            case CatalogPurchaseState.PURCHASED:
                return (
                    <button type="button" className={`${purchaseButtonClassNames.join(' ')} is-purchased`} disabled>
                        <FaCheck aria-hidden="true" className="nitro-catalog-standard-button-icon" />
                        {LocalizeText('catalog.purchase.done')}
                    </button>
                );
            case CatalogPurchaseState.SOLD_OUT:
                return (
                    <button type="button" className={purchaseButtonClassNames.join(' ')}>
                        {LocalizeText('generic.failed') + ' - ' + LocalizeText('catalog.alert.limited_edition_sold_out.title')}
                    </button>
                );
            case CatalogPurchaseState.NONE:
            default:
                return (
                    <button
                        type="button"
                        className={purchaseButtonClassNames.join(' ')}
                        disabled={purchaseOptions.extraParamRequired && (!purchaseOptions.extraData || !purchaseOptions.extraData.length)}
                        onClick={() => {
                            if (catalogSkipPurchaseConfirmation && !isLimitedEditionOffer) {
                                confirmationOpenRef.current = false;
                                setPurchaseWillBeGift(false);
                                purchase();

                                return;
                            }

                            if (!showInsufficientBalanceAlert()) {
                                confirmationOpenRef.current = true;
                                setPurchaseWillBeGift(false);
                                setPurchaseState(CatalogPurchaseState.CONFIRM);
                            }
                        }}
                    >
                        <FaShoppingCart aria-hidden="true" className="nitro-catalog-standard-button-icon" />
                        {LocalizeText('catalog.purchase_confirmation.' + (currentOffer.isRentOffer ? 'rent' : 'buy'))}
                    </button>
                );
        }
    };

    return (
        <>
            {!isBuildersClubOffer && !noGiftOption && !currentOffer.isRentOffer && (
                <button
                    type="button"
                    className="nitro-catalog-standard-button nitro-catalog-standard-gift-button"
                    disabled={
                        purchaseOptions.quantity > 1 ||
                        isOfferUnavailable ||
                        !currentOffer.giftable ||
                        isLimitedSoldOut ||
                        (purchaseOptions.extraParamRequired && (!purchaseOptions.extraData || !purchaseOptions.extraData.length))
                    }
                    onClick={() => {
                        if (showInsufficientBalanceAlert()) return;

                        confirmationOpenRef.current = true;
                        setPurchaseWillBeGift(true);
                        setPurchaseState(CatalogPurchaseState.CONFIRM);
                    }}
                >
                    <FaGift aria-hidden="true" className="nitro-catalog-standard-button-icon" />
                    {LocalizeText('catalog.purchase_confirmation.gift')}
                </button>
            )}
            <PurchaseButton />
            {confirmationOpenRef.current && (purchaseState === CatalogPurchaseState.CONFIRM || purchaseState === CatalogPurchaseState.PURCHASE) && (
                <CatalogPurchaseConfirmView
                    isGift={purchaseWillBeGift}
                    isSubmitting={purchaseState === CatalogPurchaseState.PURCHASE}
                    bundleDiscountRuleset={bundleDiscountRuleset}
                    offer={currentOffer}
                    quantity={purchaseOptions.quantity}
                    onCancel={() => {
                        confirmationOpenRef.current = false;
                        resetPlacedOfferData?.();
                        setPurchaseWillBeGift(false);
                        setPurchaseState(CatalogPurchaseState.NONE);
                    }}
                    onConfirm={() => purchase(purchaseWillBeGift)}
                />
            )}
        </>
    );
};
