import {
    CameraPublishStatusMessageEvent,
    CameraPurchaseOKMessageEvent,
    CameraStorageUrlMessageEvent,
    CompetitionStatusMessageEvent,
    GetEventDispatcher,
    GetRoomEngine,
    GetSessionDataManager,
    NitroToolbarAnimateIconEvent,
    PhotoCompetitionMessageComposer,
    PublishPhotoMessageComposer,
    PurchasePhotoMessageComposer,
    ToolbarIconEnum
} from '@olympus/renderer';
import { RefObject, useCallback, useEffect, useMemo, useState } from 'react';
import { GetConfigurationValue, LocalizeText, OpenUrl, SendMessageComposer } from '../../../../api';
import { useMessageEvent, useNotification, usePurse } from '../../../../hooks';
import { joinCameraPhotoUrl } from '../../CameraAirUtilities';

export interface CameraCheckoutPrice {
    credits: number;
    duckets: number;
    publishDucketPrice: number;
}

export type CameraCompetitionState = 'idle' | 'submitted' | 'limit' | 'email' | 'error';

export const CAMERA_POINT_CURRENCY_TYPE = 0;
export const CAMERA_POINT_ICON_TYPE = 5;

/**
 * The purchase phase behind the phone's checkout screen: the server renders the picture
 * (CameraStorageUrl), then it can be bought as a furni, published to the web or sent to
 * the competition. `photoBoxRef` is where the bought picture flies to the inventory from.
 */
export const useCameraCheckout = (base64Url: string, price: CameraCheckoutPrice, photoBoxRef: RefObject<HTMLElement>) => {
    const [pictureUrl, setPictureUrl] = useState<string>(null);
    const [publishId, setPublishId] = useState<string>(null);
    const [picturesBought, setPicturesBought] = useState(0);
    const [wasPicturePublished, setWasPicturePublished] = useState(false);
    const [isImageLoaded, setIsImageLoaded] = useState(false);
    const [hasRenderingFailed, setHasRenderingFailed] = useState(false);
    const [isWaiting, setIsWaiting] = useState(false);
    const [publishCooldown, setPublishCooldown] = useState(0);
    const [statusLocalization, setStatusLocalization] = useState('camera.purchase.pleasewait');
    const [competitionState, setCompetitionState] = useState<CameraCompetitionState>('idle');
    const { getCurrencyAmount = null } = usePurse();
    const { showConfirm = null, simpleAlert = null } = useNotification();

    const publishDisabled = useMemo(
        () => GetConfigurationValue<boolean>('camera.publish.disabled', false) || !GetConfigurationValue<boolean>('camera.photo.publishing.enabled', true),
        []
    );
    const competitionEnabled = useMemo(() => GetConfigurationValue<boolean>('camera.competition.enabled', false), []);
    const spendingDisclaimerEnabled = useMemo(() => GetConfigurationValue<boolean>('disclaimer.credit_spending.enabled', false), []);
    const [disclaimerAccepted, setDisclaimerAccepted] = useState(!spendingDisclaimerEnabled);

    const publishedPhotoUrl = useMemo(() => {
        if (!publishId) return '';
        if (/^(?:https?:)?\/\//i.test(publishId) || publishId.startsWith('/')) return publishId;

        const userName = GetSessionDataManager()?.userName ?? '';

        return `/profile/${encodeURIComponent(userName)}/photo/${encodeURIComponent(publishId)}`;
    }, [publishId]);

    const reportRenderingFailure = useCallback(() => {
        setPictureUrl(null);
        setIsImageLoaded(false);
        setHasRenderingFailed(true);
        setStatusLocalization('');
        simpleAlert(LocalizeText('camera.render.count.info'), null, null, null, LocalizeText('generic.alert.title'));
    }, [simpleAlert]);

    const onImageLoaded = useCallback(() => {
        setIsImageLoaded(true);
        setHasRenderingFailed(false);
        setStatusLocalization('camera.confirm_phase.info');
    }, []);

    const showNotEnoughCreditsAlert = useCallback(() => {
        simpleAlert(LocalizeText('catalog.alert.notenough.credits.description'), null, null, null, LocalizeText('catalog.alert.notenough.title'));
    }, [simpleAlert]);

    const showNotEnoughDucketsAlert = useCallback(() => {
        const currencyLocalization = GetConfigurationValue<string>(`activitypoint.name.${CAMERA_POINT_CURRENCY_TYPE}`, 'duckets');
        const currencyName = LocalizeText(currencyLocalization);

        simpleAlert(
            LocalizeText('catalog.alert.notenough.activitypoints.description', ['currencyname'], [currencyName]),
            null,
            null,
            null,
            LocalizeText('catalog.alert.notenough.activitypoints.title', ['currencyname'], [currencyName])
        );
    }, [simpleAlert]);

    const animatePictureToInventory = useCallback(() => {
        const sourceBox = photoBoxRef.current;

        if (!sourceBox || !pictureUrl) return;

        const transitionImage = new Image();
        const sourceBounds = sourceBox.getBoundingClientRect();
        const transitionEvent = new NitroToolbarAnimateIconEvent(transitionImage, sourceBounds.x, sourceBounds.y);

        transitionImage.src = pictureUrl;
        transitionImage.width = 120;
        transitionImage.height = 120;
        transitionEvent.iconName = ToolbarIconEnum.INVENTORY;
        GetEventDispatcher().dispatchEvent(transitionEvent);
    }, [photoBoxRef, pictureUrl]);

    useMessageEvent<CameraPurchaseOKMessageEvent>(CameraPurchaseOKMessageEvent, () => {
        animatePictureToInventory();
        setPicturesBought((value) => value + 1);
        setStatusLocalization('camera.purchase.successful');
        setIsWaiting(false);
    });

    useMessageEvent<CameraPublishStatusMessageEvent>(CameraPublishStatusMessageEvent, (event) => {
        const parser = event.getParser();
        const secondsToWait = Math.max(0, parser.secondsToWait);

        setWasPicturePublished(parser.ok);
        setStatusLocalization(parser.ok ? 'camera.publish.successful' : '');
        setIsWaiting(false);

        if (parser.ok) {
            setPublishId(parser.extraDataId);
            setPublishCooldown(0);
            return;
        }

        setPublishCooldown(secondsToWait);
        simpleAlert(
            LocalizeText('camera.publish.wait', ['minutes'], [(Math.floor(secondsToWait / 60) + 1).toString()]),
            null,
            null,
            null,
            LocalizeText('generic.alert.title')
        );
    });

    useMessageEvent<CompetitionStatusMessageEvent>(CompetitionStatusMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.ok) {
            setCompetitionState('submitted');
            setStatusLocalization('camera.competition.submitted.status');
        } else {
            switch (parser.errorReason) {
                case 'too-many-submits':
                    setCompetitionState('limit');
                    break;
                case 'email-not-verified':
                    setCompetitionState('email');

                    showConfirm(
                        LocalizeText('camera.competition.email.not.verified'),
                        () => {
                            const verificationUrl = GetConfigurationValue<string>('email.verification.url', '');

                            if (verificationUrl) OpenUrl(verificationUrl);
                        },
                        () => undefined,
                        LocalizeText('email.settings'),
                        LocalizeText('groupforum.settings.cancel'),
                        LocalizeText('generic.alert.title')
                    );
                    break;
                default:
                    setCompetitionState('error');
                    break;
            }

            setStatusLocalization('generic.failed');
        }

        setIsWaiting(false);
    });

    useMessageEvent<CameraStorageUrlMessageEvent>(CameraStorageUrlMessageEvent, (event) => {
        const parser = event.getParser();
        const imageBaseUrl = GetConfigurationValue<string>('stories.image_url_base', '') || GetConfigurationValue<string>('camera.url', '');
        const nextPictureUrl = joinCameraPhotoUrl(imageBaseUrl, parser.url);

        setIsImageLoaded(false);
        setHasRenderingFailed(false);

        if (!nextPictureUrl) {
            reportRenderingFailure();
            return;
        }

        setPictureUrl(nextPictureUrl);
    });

    const competitionClosed = ['submitted', 'limit', 'error'].includes(competitionState);
    const canBuy = !isWaiting && isImageLoaded && disclaimerAccepted;
    const canPublish = !isWaiting && isImageLoaded && publishCooldown <= 0;
    const canSubmit = !isWaiting && isImageLoaded && !competitionClosed;

    const processAction = (type: 'buy' | 'publish' | 'competition') => {
        switch (type) {
            case 'buy':
                if (!canBuy) return;

                if (price.credits > getCurrencyAmount(-1)) {
                    showNotEnoughCreditsAlert();
                    return;
                }

                if (price.duckets > getCurrencyAmount(CAMERA_POINT_CURRENCY_TYPE)) {
                    showNotEnoughDucketsAlert();
                    return;
                }

                setIsWaiting(true);
                setStatusLocalization('camera.purchase.pleasewait');

                if (spendingDisclaimerEnabled) setDisclaimerAccepted(false);

                SendMessageComposer(new PurchasePhotoMessageComposer(''));
                return;
            case 'publish':
                if (!canPublish) return;

                if (price.publishDucketPrice > getCurrencyAmount(CAMERA_POINT_CURRENCY_TYPE)) {
                    showNotEnoughDucketsAlert();
                    return;
                }

                setIsWaiting(true);
                setStatusLocalization('camera.purchase.pleasewait');
                SendMessageComposer(new PublishPhotoMessageComposer());
                return;
            case 'competition':
                if (!canSubmit) return;

                setIsWaiting(true);
                setStatusLocalization('camera.purchase.pleasewait');
                SendMessageComposer(new PhotoCompetitionMessageComposer());
                return;
        }
    };

    useEffect(() => {
        if (!base64Url) return;

        GetRoomEngine().saveBase64AsScreenshot(base64Url);
    }, [base64Url]);

    useEffect(() => {
        if (publishCooldown <= 0) return;

        const timer = window.setTimeout(() => setPublishCooldown(0), publishCooldown * 1000);

        return () => window.clearTimeout(timer);
    }, [publishCooldown]);

    return {
        pictureUrl,
        isImageLoaded,
        hasRenderingFailed,
        isWaiting,
        statusLocalization,
        picturesBought,
        wasPicturePublished,
        publishedPhotoUrl,
        publishDisabled,
        competitionEnabled,
        competitionState,
        spendingDisclaimerEnabled,
        disclaimerAccepted,
        setDisclaimerAccepted,
        canBuy,
        canPublish,
        canSubmit,
        onImageLoaded,
        reportRenderingFailure,
        processAction
    };
};
