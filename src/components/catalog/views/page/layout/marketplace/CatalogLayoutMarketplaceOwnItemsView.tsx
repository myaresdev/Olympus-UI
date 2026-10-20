import {
    CancelAllMarketplaceOffersMessageComposer,
    CancelMarketplaceOfferMessageComposer,
    ClearOwnMarketplaceHistoryMessageComposer,
    GetMarketplaceOwnOffersMessageComposer,
    MarketplaceCancelAllOffersResultEvent,
    MarketplaceCancelOfferResultEvent,
    MarketplaceClearOwnHistoryResultEvent,
    MarketplaceOwnOffersEvent,
    RedeemMarketplaceOfferCreditsMessageComposer
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocalizeText, localizeWithFallback, MarketPlaceOfferState, MarketplaceOfferData, NotificationAlertType, SendMessageComposer } from '../../../../../../api';
import { Button, Column, Flex, Text } from '../../../../../../common';
import { useMessageEvent, useNotification } from '../../../../../../hooks';
import { CatalogLayoutProps } from '../CatalogLayout.types';
import { CatalogLayoutMarketplaceItemView, OWN_OFFER } from './CatalogLayoutMarketplaceItemView';

export const CatalogLayoutMarketplaceOwnItemsView: FC<CatalogLayoutProps> = (props) => {
    const [creditsWaiting, setCreditsWaiting] = useState(0);
    const [offers, setOffers] = useState<MarketplaceOfferData[]>([]);
    const { simpleAlert = null, showConfirm = null } = useNotification();
    const isRedeemingRef = useRef<boolean>(false);
    const pendingCancelsRef = useRef<Set<number>>(new Set());
    const batchPendingRef = useRef<boolean>(false);

    useMessageEvent<MarketplaceOwnOffersEvent>(MarketplaceOwnOffersEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        const offers = parser.offers.map((offer) => {
            const newOffer = new MarketplaceOfferData(
                offer.offerId,
                offer.furniId,
                offer.furniType,
                offer.extraData,
                offer.stuffData,
                offer.price,
                offer.status,
                offer.averagePrice,
                offer.offerCount
            );

            newOffer.timeLeftMinutes = offer.timeLeftMinutes;

            return newOffer;
        });

        setCreditsWaiting(parser.creditsWaiting);
        setOffers(offers);
    });

    useMessageEvent<MarketplaceCancelOfferResultEvent>(MarketplaceCancelOfferResultEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        if (!parser.success) {
            simpleAlert(
                LocalizeText('catalog.marketplace.cancel_failed'),
                NotificationAlertType.DEFAULT,
                null,
                null,
                LocalizeText('catalog.marketplace.operation_failed.topic')
            );

            return;
        }

        setOffers((prevValue) => prevValue.filter((value) => value.offerId !== parser.offerId));
    });

    useMessageEvent<MarketplaceCancelAllOffersResultEvent>(MarketplaceCancelAllOffersResultEvent, (event) => {
        const parser = event.getParser();

        batchPendingRef.current = false;

        if (!parser) return;

        if (!parser.success) {
            simpleAlert(
                localizeWithFallback('shop.marketplace.recall.failed', 'Ritiro fallito.'),
                NotificationAlertType.DEFAULT,
                null,
                null,
                LocalizeText('catalog.marketplace.operation_failed.topic')
            );

            return;
        }

        const removed = new Set(parser.offerIds);

        setOffers((prevValue) => prevValue.filter((value) => !removed.has(value.offerId)));
    });

    useMessageEvent<MarketplaceClearOwnHistoryResultEvent>(MarketplaceClearOwnHistoryResultEvent, (event) => {
        const parser = event.getParser();

        batchPendingRef.current = false;

        if (!parser) return;

        if (!parser.success) {
            simpleAlert(
                localizeWithFallback('shop.marketplace.clear.history.failed', 'Non è stato possibile svuotare la lista.'),
                NotificationAlertType.DEFAULT,
                null,
                null,
                LocalizeText('catalog.marketplace.operation_failed.topic')
            );

            return;
        }

        SendMessageComposer(new GetMarketplaceOwnOffersMessageComposer());
    });

    const soldOffers = useMemo(() => {
        return offers.filter((value) => value.status === MarketPlaceOfferState.SOLD);
    }, [offers]);

    const openOffers = useMemo(() => offers.filter((value) => value.status === MarketPlaceOfferState.ONGOING), [offers]);
    const expiredOffers = useMemo(() => offers.filter((value) => value.status === MarketPlaceOfferState.EXPIRED), [offers]);

    const runBatch = (message: string, composer: () => void) => {
        if (batchPendingRef.current) return;

        showConfirm(
            message,
            () => {
                if (batchPendingRef.current) return;

                batchPendingRef.current = true;
                setTimeout(() => (batchPendingRef.current = false), 5000);

                composer();
            },
            null
        );
    };

    const recallAllOffers = () =>
        runBatch(
            localizeWithFallback('shop.marketplace.recall.all.items', 'Sei sicuro/a di voler ritirare tutte le tue offerte dal mercatino?'),
            () => SendMessageComposer(new CancelAllMarketplaceOffersMessageComposer())
        );

    const clearExpiredOffers = () =>
        runBatch(
            localizeWithFallback('shop.marketplace.clear.history.expired', 'Ritirare tutte le offerte scadute? I Furni torneranno nel tuo inventario.'),
            () => SendMessageComposer(new ClearOwnMarketplaceHistoryMessageComposer(MarketPlaceOfferState.EXPIRED))
        );

    const redeemSoldOffers = useCallback(() => {
        if (isRedeemingRef.current) return;

        isRedeemingRef.current = true;

        setOffers((prevValue) => {
            const idsToDelete = soldOffers.map((value) => value.offerId);

            return prevValue.filter((value) => idsToDelete.indexOf(value.offerId) === -1);
        });

        // Without this the redeem panel stays visible (creditsWaiting > 0) after
        // the sold offers are optimistically removed, showing "get 0 sold items".
        setCreditsWaiting(0);

        SendMessageComposer(new RedeemMarketplaceOfferCreditsMessageComposer());

        setTimeout(() => (isRedeemingRef.current = false), 3000);
    }, [soldOffers]);

    const takeItemBack = (offerData: MarketplaceOfferData) => {
        if (pendingCancelsRef.current.has(offerData.offerId)) return;

        pendingCancelsRef.current.add(offerData.offerId);

        SendMessageComposer(new CancelMarketplaceOfferMessageComposer(offerData.offerId));

        setTimeout(() => pendingCancelsRef.current.delete(offerData.offerId), 2000);
    };

    useEffect(() => {
        SendMessageComposer(new GetMarketplaceOwnOffersMessageComposer());
    }, []);

    return (
        <Column overflow="hidden">
            {creditsWaiting <= 0 && (
                <Text center className="bg-muted rounded p-1">
                    {LocalizeText('catalog.marketplace.redeem.no_sold_items')}
                </Text>
            )}
            {creditsWaiting > 0 && (
                <Column center className="bg-muted rounded p-2" gap={1}>
                    <Text>
                        {LocalizeText(
                            'catalog.marketplace.redeem.get_credits',
                            ['count', 'credits'],
                            [soldOffers.length.toString(), creditsWaiting.toString()]
                        )}
                    </Text>
                    <Button className="mt-1" onClick={redeemSoldOffers}>
                        {LocalizeText('catalog.marketplace.offer.redeem')}
                    </Button>
                </Column>
            )}
            <Column gap={1} overflow="hidden">
                <Flex alignItems="center" gap={1} justifyContent="between">
                    <Text shrink truncate fontWeight="bold">
                        {LocalizeText('catalog.marketplace.items_found', ['count'], [offers.length.toString()])}
                    </Text>
                    {(openOffers.length > 1 || expiredOffers.length > 1) && (
                        <Flex gap={1}>
                            {openOffers.length > 1 && (
                                <Button variant="secondary" onClick={recallAllOffers}>
                                    {localizeWithFallback('shop.marketplace.recall.all.button', 'Ritira tutto')}
                                </Button>
                            )}
                            {expiredOffers.length > 1 && (
                                <Button variant="secondary" onClick={clearExpiredOffers}>
                                    {localizeWithFallback('shop.marketplace.clear.history.expired.button', 'Ritira scadute')}
                                </Button>
                            )}
                        </Flex>
                    )}
                </Flex>
                <Column className="nitro-catalog-layout-marketplace-grid" overflow="auto">
                    {offers.length > 0 &&
                        offers.map((offer) => (
                            <CatalogLayoutMarketplaceItemView key={offer.offerId} offerData={offer} type={OWN_OFFER} onClick={takeItemBack} />
                        ))}
                </Column>
            </Column>
        </Column>
    );
};
