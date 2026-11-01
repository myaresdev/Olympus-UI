import { GetTargetedOfferComposer, PurchaseTargetedOfferComposer, TargetedOfferData } from '@olympus/renderer';
import { Dispatch, SetStateAction, useMemo, useState } from 'react';
import {
    clampTargetedOfferQuantity,
    FriendlyTime,
    GetConfigurationValue,
    getTargetedOfferPurchaseBlock,
    LocalizeText,
    SanitizeHtml,
    SendMessageComposer
} from '../../../../api';
import { Button, Column, Flex, LayoutCurrencyIcon, NitroCardContentView, NitroCardHeaderView, NitroCardView, Text } from '../../../../common';
import { usePurse } from '../../../../hooks';

let isBuyingOffer = false;

export const OfferWindowView = (props: { offer: TargetedOfferData; setOpen: Dispatch<SetStateAction<boolean>> }) => {
    const { offer = null, setOpen = null } = props;

    const { getCurrencyAmount } = usePurse();

    const [chosenAmount, setAmount] = useState<number>(1);
    // Held inside 1..purchaseLimit: an emptied field (NaN) or a value past the limit was sent as typed.
    const amount = clampTargetedOfferQuantity(chosenAmount, offer?.purchaseLimit ?? 1);

    // An offer priced only in activity points needs no credits; the price is per offer, so it scales with the amount.
    const purchaseBlock = useMemo(
        () => (offer ? getTargetedOfferPurchaseBlock(offer, getCurrencyAmount(-1), getCurrencyAmount(offer.activityPointType), amount) : 'limit'),
        [offer, getCurrencyAmount, amount]
    );

    const expirationTime = () => {
        let expirationTime = Math.max(0, (offer.expirationTime - Date.now()) / 1000);

        return FriendlyTime.format(expirationTime);
    };

    const buyOffer = () => {
        if (isBuyingOffer || purchaseBlock !== null) return;

        isBuyingOffer = true;

        SendMessageComposer(new PurchaseTargetedOfferComposer(offer.id, amount));
        SendMessageComposer(new GetTargetedOfferComposer());

        setTimeout(() => (isBuyingOffer = false), 5000);
    };

    if (!offer) return;

    return (
        <NitroCardView className="ui-flat ui-flat--forms nitro-targeted-offer" theme="primary-slim" uniqueKey="targeted-offer">
            <NitroCardHeaderView headerText={LocalizeText(offer.title)} onCloseClick={(event) => setOpen(false)} />
            <div className="container-fluid p-1 relative justify-center items-center cursor-pointer gap-3 bg-danger">
                {LocalizeText('targeted.offer.timeleft', ['timeleft'], [expirationTime()])}
            </div>
            <NitroCardContentView gap={1}>
                <Flex fullHeight gap={1}>
                    <Flex column className="w-75 text-black" gap={1}>
                        <Column fullHeight className="bg-warning p-2">
                            <h4>{LocalizeText(offer.title)}</h4>
                            <div dangerouslySetInnerHTML={{ __html: SanitizeHtml(offer.description) }} />
                        </Column>
                        <Flex alignItems="center" alignSelf="center" gap={2} justifyContent="center">
                            {offer.purchaseLimit > 1 && (
                                <div className="flex gap-1">
                                    <Text variant="muted">{LocalizeText('catalog.bundlewidget.quantity')}</Text>
                                    <input
                                        max={offer.purchaseLimit}
                                        min={1}
                                        type="number"
                                        value={amount}
                                        onChange={(evt) => setAmount(parseInt(evt.target.value))}
                                    />
                                </div>
                            )}
                            <Button disabled={purchaseBlock !== null} variant="primary" onClick={() => buyOffer()}>
                                {LocalizeText('targeted.offer.button.buy')}
                            </Button>
                        </Flex>
                    </Flex>
                    <div
                        className="w-50 h-full"
                        style={{ background: `url(${GetConfigurationValue('image.library.url') + offer.imageUrl}) no-repeat center` }}
                    />
                </Flex>
                <Flex column alignItems="center" className="price-ray absolute" justifyContent="center">
                    <Text>{LocalizeText('targeted.offer.price.label')}</Text>
                    {offer.priceInCredits > 0 && (
                        <div className="flex gap-1">
                            <Text variant="light">{offer.priceInCredits * amount}</Text>
                            <LayoutCurrencyIcon type={-1} />
                        </div>
                    )}
                    {offer.priceInActivityPoints > 0 && (
                        <div className="flex gap-1">
                            <Text className="ubuntu-bold" variant="light">
                                +{offer.priceInActivityPoints * amount}
                            </Text>{' '}
                            <LayoutCurrencyIcon type={offer.activityPointType} />
                        </div>
                    )}
                </Flex>
            </NitroCardContentView>
        </NitroCardView>
    );
};
