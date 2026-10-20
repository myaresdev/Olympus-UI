import { FC, useEffect, useState } from 'react';
import { FaPen, FaTrophy } from 'react-icons/fa';
import { LocalizeText, ProductTypeEnum, SanitizeHtml } from '../../../../../api';
import { Text } from '../../../../../common';
import { getCatalogGridMetrics, useCatalogData, useCatalogDisplayPreferences, useCatalogUiState } from '../../../../../hooks';
import { CatalogAddOnBadgeWidgetView } from '../widgets/CatalogAddOnBadgeWidgetView';
import { CatalogItemGridWidgetView } from '../widgets/CatalogItemGridWidgetView';
import { CatalogLimitedItemWidgetView } from '../widgets/CatalogLimitedItemWidgetView';
import { CatalogPreviewControls } from '../widgets/CatalogPreviewControls';
import { CatalogProductDetailsView } from '../widgets/CatalogProductDetailsView';
import { CatalogPurchaseSelectionPrompt } from '../widgets/CatalogPurchaseSelectionPrompt';
import { CatalogPurchaseWidgetView } from '../widgets/CatalogPurchaseWidgetView';
import { CatalogTotalPriceWidget } from '../widgets/CatalogTotalPriceWidget';
import { CatalogViewProductWidgetView } from '../widgets/CatalogViewProductWidgetView';
import { CatalogLayoutProps } from './CatalogLayout.types';

export const CatalogLayoutTrophiesView: FC<CatalogLayoutProps> = (props) => {
    const { page = null } = props;
    const [trophyText, setTrophyText] = useState<string>('');
    const { currentOffer = null, roomPreviewer = null } = useCatalogData();
    const { setPurchaseOptions = null } = useCatalogUiState();
    const { density = 'standard', showTilePrices = true } = useCatalogDisplayPreferences();
    const gridMetrics = getCatalogGridMetrics(density);

    useEffect(() => {
        if (!currentOffer) return;

        setPurchaseOptions((prevValue) => {
            const newValue = { ...prevValue };

            newValue.extraData = trophyText;

            return newValue;
        });
    }, [currentOffer, trophyText, setPurchaseOptions]);

    const teaserText = page?.localization.getText(0) ?? '';
    const hasTeaserText = !!teaserText.replace(/<[^>]*>/g, '').trim();
    const canPurchase = currentOffer && trophyText.trim().length > 0;

    return (
        <div className="nitro-catalog-default-layout nitro-catalog-trophy-layout flex flex-col h-full gap-2">
            <div className="nitro-catalog-product-view">
                {currentOffer && (
                    <div className="nitro-catalog-offer-panel flex gap-0">
                        <div
                            className={`nitro-catalog-offer-preview relative flex items-center justify-center ${currentOffer.product.productType === ProductTypeEnum.BADGE ? 'is-badge' : ''}`}
                            style={{ flex: '1 1 auto', minWidth: 0, width: '100%' }}
                        >
                            <div className="nitro-catalog-preview-details">
                                <CatalogProductDetailsView offer={currentOffer} />
                            </div>
                            <div className="nitro-catalog-preview-limited">
                                <CatalogLimitedItemWidgetView />
                            </div>
                            <div className="nitro-catalog-offer-price-chip">
                                <CatalogTotalPriceWidget classNames={['nitro-catalog-offer-price-chip-value']} />
                            </div>
                            {currentOffer.product.productType !== ProductTypeEnum.BADGE && (
                                <>
                                    <CatalogPreviewControls productType={currentOffer.product.productType} roomPreviewer={roomPreviewer} />
                                    <CatalogViewProductWidgetView height={348} />
                                    <CatalogAddOnBadgeWidgetView className="bg-muted rounded bottom-1 right-1 absolute" />
                                </>
                            )}
                            {currentOffer.product.productType === ProductTypeEnum.BADGE && <CatalogAddOnBadgeWidgetView className="scale-200" />}
                        </div>
                    </div>
                )}

                {!currentOffer && (
                    <div className={`nitro-catalog-welcome flex items-center gap-3 ${hasTeaserText ? '' : 'justify-center is-image-only'}`}>
                        {!!page.localization.getImage(1) && (
                            <img alt="" className="w-[70px] h-[70px] object-contain rounded shrink-0" src={page.localization.getImage(1)} />
                        )}
                        {hasTeaserText && <Text className="text-[11px]! text-muted" dangerouslySetInnerHTML={{ __html: SanitizeHtml(teaserText) }} />}
                    </div>
                )}
            </div>

            {/* The inscription is what the purchase sends as extraData, so it is a
                row of the layout rather than a field over the preview - hence the
                fourth track .nitro-catalog-trophy-layout adds.
                The window body is a fixed 493: a 14px caption and a 47px field are
                what that height leaves once the stage has the 240 it has on every
                other page, one whole row of tiles and the pills. Every pixel this
                block grows comes straight off the stage, which is why the hint
                shares the caption's row instead of taking one of its own. */}
            <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5">
                    <FaPen className="text-[8px] text-warning shrink-0" />
                    <span className="text-[9px] font-bold text-muted uppercase tracking-wider shrink-0">
                        {LocalizeText('catalog.trophies.inscription')}
                    </span>
                    {currentOffer && !canPurchase && (
                        <span className="text-[9px] text-warning italic min-w-0 truncate">{LocalizeText('catalog.trophies.write.hint')}</span>
                    )}
                    <span className={`text-[9px] ml-auto shrink-0 ${trophyText.length > 180 ? 'text-danger font-bold' : 'text-muted'}`}>
                        {trophyText.length}/200
                    </span>
                </div>
                <div className="relative">
                    <textarea
                        className={`nitro-catalog-trophy-inscription w-full h-[47px] text-[11px] rounded p-2 pr-3 resize-none focus:outline-none transition-all border-2 ${trophyText.length > 0 ? 'has-text' : ''}`}
                        maxLength={200}
                        placeholder={LocalizeText('catalog.trophies.inscription.placeholder')}
                        value={trophyText}
                        onChange={(event) => setTrophyText(event.target.value)}
                    />
                    {trophyText.length > 0 && <FaTrophy className="absolute top-1.5 right-2 text-[10px] text-warning/30" />}
                </div>
            </div>

            <div className="nitro-catalog-grid-shell flex-1 overflow-auto min-h-0">
                <CatalogItemGridWidgetView
                    className={`nitro-catalog-grid nitro-catalog-grid-density-${density}`}
                    showPrices={showTilePrices}
                    {...gridMetrics}
                />
            </div>

            <div className="nitro-catalog-purchase-row flex items-center justify-end">
                {currentOffer ? (
                    <div className="nitro-catalog-offer-actions flex gap-1.5">
                        <CatalogPurchaseWidgetView />
                    </div>
                ) : (
                    <CatalogPurchaseSelectionPrompt />
                )}
            </div>
        </div>
    );
};
