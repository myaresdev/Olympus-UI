import { CreateLinkEvent } from '@olympus/renderer';
import { CSSProperties, FC, useRef } from 'react';
import { LocalizeText } from '../../../../api';
import { LayoutCurrencyIcon } from '../../../../common';
import { PearPhoneIcons as CameraPhoneIcons } from '../../../../common/phone/PearPhoneIcons';
import { gramText } from '../../../phone/gram/gramTexts';
import { CameraPhonePhoto } from '../CameraPhonePhoto';
import { CAMERA_POINT_ICON_TYPE, CameraCheckoutPrice, useCameraCheckout } from './useCameraCheckout';

export interface CameraPhoneCheckoutScreenProps {
    base64Url: string;
    price: CameraCheckoutPrice;
    frameBox: CSSProperties;
    photoStyle: CSSProperties;
    devicePixelRatio: number;
    onBack: () => void;
    onClose: () => void;
}

const competitionHeading = (state: string): string => {
    if (state === 'submitted') return 'camera.competition.submitted.info';
    if (state === 'limit') return 'camera.competition.limit.info';

    return 'camera.competition.header';
};

/** The purchase phase drawn inside the phone: status above the photograph, buy and publish in the band. */
export const CameraPhoneCheckoutScreen: FC<CameraPhoneCheckoutScreenProps> = (props) => {
    const { base64Url = null, price = null, frameBox, photoStyle, devicePixelRatio = 1, onBack = null, onClose = null } = props;
    const photoBoxRef = useRef<HTMLDivElement>(null);
    const checkout = useCameraCheckout(base64Url, price, photoBoxRef);
    const { pictureUrl, isImageLoaded, hasRenderingFailed, statusLocalization, picturesBought, wasPicturePublished, processAction } = checkout;
    const showPublish = !checkout.publishDisabled && !wasPicturePublished;

    if (!price) return null;

    return (
        <>
            <div className="nitro-camera-phone__header">
                <button type="button" className="nitro-camera-phone__back" aria-label={LocalizeText('generic.back')} onClick={onBack}>
                    <CameraPhoneIcons.Chevron />
                </button>
                {/* «Compra la Foto»: the longer confirm-phase title runs past the neck of the pear */}
                <span className="nitro-camera-phone__heading">{LocalizeText('camera.purchase.header')}</span>
            </div>
            <div className="nitro-camera-phone__notes">
                <p className="nitro-camera-phone__note nitro-camera-phone__note--status" role="status">
                    {statusLocalization ? LocalizeText(statusLocalization) : ''}
                </p>
                {picturesBought > 0 && (
                    <p className="nitro-camera-phone__note">
                        <strong>{LocalizeText('camera.purchase.count.info')}</strong> {picturesBought}
                        <button type="button" className="nitro-camera-phone__link" onClick={() => CreateLinkEvent('inventory/show/furni')}>
                            {LocalizeText('camera.open.inventory')}
                        </button>
                    </p>
                )}
                {wasPicturePublished && (
                    <p className="nitro-camera-phone__note">
                        {LocalizeText('camera.publish.success.short.info')}
                        {checkout.publishedPhotoUrl && (
                            <a className="nitro-camera-phone__link" href={checkout.publishedPhotoUrl} rel="noreferrer" target="_blank">
                                {LocalizeText('camera.link.to.published')}
                            </a>
                        )}
                    </p>
                )}
                {checkout.competitionEnabled && (
                    <p className="nitro-camera-phone__note">
                        {LocalizeText(competitionHeading(checkout.competitionState))}
                        <button type="button" className="nitro-camera-phone__link" disabled={!checkout.canSubmit} onClick={() => processAction('competition')}>
                            {LocalizeText('generic.submit')}
                        </button>
                    </p>
                )}
                {checkout.spendingDisclaimerEnabled && (
                    <label className="nitro-camera-phone__note nitro-camera-phone__note--check">
                        <input type="checkbox" checked={checkout.disclaimerAccepted} onChange={(event) => checkout.setDisclaimerAccepted(event.target.checked)} />
                        <span>{LocalizeText('disclaimer.credit_spending')}</span>
                    </label>
                )}
                <p className="nitro-camera-phone__note nitro-camera-phone__note--muted">{LocalizeText('camera.warning.disclaimer')}</p>
            </div>
            <CameraPhonePhoto
                boxRef={photoBoxRef}
                src={hasRenderingFailed ? '' : pictureUrl}
                frameBox={frameBox}
                photoStyle={photoStyle}
                devicePixelRatio={devicePixelRatio}
                onLoad={checkout.onImageLoaded}
                onError={checkout.reportRenderingFailure}
            >
                {!isImageLoaded && !hasRenderingFailed && <div className="nitro-camera-phone__photo-veil">{LocalizeText('camera.loading')}</div>}
                {hasRenderingFailed && <div className="nitro-camera-phone__photo-veil nitro-camera-phone__photo-veil--failed" aria-hidden="true" />}
            </CameraPhonePhoto>
            <div className="nitro-camera-phone__controls nitro-camera-phone__controls--checkout">
                <button type="button" className="nitro-camera-phone__round" aria-label={LocalizeText('generic.close')} onClick={onClose}>
                    <CameraPhoneIcons.Close />
                </button>
                <button
                    type="button"
                    className="nitro-camera-phone__checkout nitro-camera-phone__offer"
                    title={LocalizeText('camera.purchase.header')}
                    disabled={!checkout.canBuy}
                    onClick={() => processAction('buy')}
                >
                    <span className="nitro-camera-phone__offer-label">{LocalizeText(picturesBought ? 'camera.buy.another.button.text' : 'catalog.purchase_confirmation.buy')}</span>
                    <span className="nitro-camera-phone__offer-price">
                        <strong>{price.credits}</strong>
                        <LayoutCurrencyIcon type={-1} />
                        {price.duckets > 0 && (
                            <>
                                <strong>{price.duckets}</strong>
                                <LayoutCurrencyIcon type={CAMERA_POINT_ICON_TYPE} />
                            </>
                        )}
                    </span>
                </button>
                {showPublish && (
                    <button
                        type="button"
                        className="nitro-camera-phone__offer nitro-camera-phone__offer--publish"
                        title={LocalizeText('camera.publish.detailed.explanation')}
                        disabled={!checkout.canPublish}
                        onClick={() => processAction('publish')}
                    >
                        <span className="nitro-camera-phone__offer-label">{gramText.cameraPublish()}</span>
                        <span className="nitro-camera-phone__offer-price">
                            <strong>{price.publishDucketPrice}</strong>
                            <LayoutCurrencyIcon type={CAMERA_POINT_ICON_TYPE} />
                        </span>
                    </button>
                )}
            </div>
        </>
    );
};
