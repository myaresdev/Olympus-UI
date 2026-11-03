import { GetRoomEngine, IRoomCameraWidgetEffect, NitroTexture, TextureUtils } from '@olympus/renderer';
import { FC, useEffect, useRef, useState } from 'react';
import { CameraPicture, GetRoomSession, getViewfinderRoomFrame, HotelAppName, localizeWithFallback, LocalizeText, PlaySound, SoundNames } from '../../../api';
import { DraggableWindow, DraggableWindowPosition } from '../../../common';
import { useWindowFitZoom } from '../../../common/card/useWindowFitZoom';
import { useCamera, useDevicePixelRatio, useNotification } from '../../../hooks';
import { getNextEmptyCameraSlot, willFillLastCameraSlot } from '../CameraAirUtilities';
import { PearPhoneIcons as CameraPhoneIcons } from '../../../common/phone/PearPhoneIcons';
import { PearPhoneShell } from '../../../common/phone/PearPhoneShell';
import { CAPTURE_SIZE, FRAME_LEFT, FRAME_TOP } from '../../../common/phone/pearPhoneShape';
import { PEAR_PHONE_WINDOW_KEY } from '../../../state/pearPhone';
import { CameraPhonePhoto } from './CameraPhonePhoto';
import { CameraCheckoutPrice, CameraPhoneCheckoutScreen } from './checkout';
import { CameraPhoneEditScreen } from './editor/CameraPhoneEditScreen';

export interface CameraWidgetCaptureViewProps {
    onClose: () => void;
    onEdit: () => void;
    onDelete: () => void;
    /** The selected photograph is being edited: the phone shows the effect lab instead of the detail. */
    editing?: boolean;
    availableEffects?: IRoomCameraWidgetEffect[];
    myLevel?: number;
    onEditorCancel?: () => void;
    onCheckout?: (pictureUrl: string) => void;
    /** The processed picture is at the checkout: the phone shows the purchase screen. */
    checkoutUrl?: string;
    price?: CameraCheckoutPrice;
    onCheckoutBack?: () => void;
    /** Home bar: leave the camera for the phone launcher. */
    onHome?: () => void;
}

type CaptureScreen = 'live' | 'roll';

const CAMERA_ROLL_LIMIT: number = 5;
let hasShownFullRollAlert: boolean = false;

export const CameraWidgetCaptureView: FC<CameraWidgetCaptureViewProps> = (props) => {
    const { onClose = null, onEdit = null, onDelete = null, editing = false, availableEffects = [], myLevel = 1, onEditorCancel = null, onCheckout = null, checkoutUrl = null, price = null, onCheckoutBack = null, onHome = null } = props;
    const {
        cameraRoll = Array(CAMERA_ROLL_LIMIT).fill(null),
        setCameraRoll = null,
        selectedPictureIndex = -1,
        setSelectedPictureIndex = null,
        activePictureSlotIndex = 0,
        setActivePictureSlotIndex = null
    } = useCamera();
    const { simpleAlert = null } = useNotification();
    const [screen, setScreen] = useState<CaptureScreen>('live');
    const phoneRef = useRef<HTMLDivElement>(null);
    const frameRef = useRef<HTMLDivElement>(null);
    const flashRef = useRef<HTMLDivElement>(null);
    const isTakingPictureRef = useRef(false);
    const isMountedRef = useRef(true);
    const pendingCapturedSlotRef = useRef(-1);
    const pendingShouldShowFullAlertRef = useRef(false);

    const selectedPicture = selectedPictureIndex > -1 ? cameraRoll[selectedPictureIndex] : null;
    const pictureCount = cameraRoll.filter((picture) => !!picture).length;
    const lastPicture = [...cameraRoll].reverse().find((picture) => !!picture) ?? null;
    const devicePixelRatio = useDevicePixelRatio() || 1;
    const isCheckout = !!checkoutUrl && !!price;
    const isEditing = editing && !!selectedPicture && !isCheckout;
    const isLive = screen === 'live' && !selectedPicture && !isCheckout;

    useEffect(() => {
        isMountedRef.current = true;

        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        const capturedSlot = pendingCapturedSlotRef.current;

        if (capturedSlot < 0) return;

        pendingCapturedSlotRef.current = -1;

        const nextEmptySlot = getNextEmptyCameraSlot(cameraRoll);

        if (nextEmptySlot >= 0) {
            setActivePictureSlotIndex(nextEmptySlot);
            pendingShouldShowFullAlertRef.current = false;
            return;
        }

        setActivePictureSlotIndex(capturedSlot);

        if (pendingShouldShowFullAlertRef.current && !hasShownFullRollAlert) {
            hasShownFullRollAlert = true;
            simpleAlert(LocalizeText('camera.full.body'), null, null, null, LocalizeText('camera.full.header'));
        }

        pendingShouldShowFullAlertRef.current = false;
    }, [cameraRoll, setActivePictureSlotIndex, simpleAlert]);

    const takePicture = async () => {
        if (isTakingPictureRef.current) return;

        const frame = getViewfinderRoomFrame(frameRef.current, CAPTURE_SIZE, CAPTURE_SIZE);

        if (!frame) return;

        isTakingPictureRef.current = true;

        const targetSlot = activePictureSlotIndex >= 0 && activePictureSlotIndex < CAMERA_ROLL_LIMIT ? activePictureSlotIndex : 0;
        let texture: NitroTexture = null;

        try {
            texture = GetRoomEngine().createTextureFromRoom(GetRoomSession().roomId, 1, frame);

            if (!texture) return;

            PlaySound(SoundNames.CAMERA_SHUTTER);
            flashRef.current?.classList.remove('nitro-camera-capture__flash--active');
            // Restart the CSS flash even when two photographs are taken quickly.
            void flashRef.current?.offsetWidth;
            flashRef.current?.classList.add('nitro-camera-capture__flash--active');

            const imageUrl = await TextureUtils.generateImageUrl(texture);

            if (!imageUrl || !isMountedRef.current) {
                texture?.destroy?.(true);
                texture = null;

                if (isMountedRef.current) {
                    simpleAlert(LocalizeText('camera.alert.too_much_stuff'), null, null, null, LocalizeText('generic.alert.title'));
                }

                return;
            }

            cameraRoll[targetSlot]?.texture?.destroy?.(true);

            const nextRoll = Array.from({ length: CAMERA_ROLL_LIMIT }, (_, index) => cameraRoll[index] ?? null);

            nextRoll[targetSlot] = new CameraPicture(texture, imageUrl);
            pendingCapturedSlotRef.current = targetSlot;
            pendingShouldShowFullAlertRef.current = !hasShownFullRollAlert && willFillLastCameraSlot(cameraRoll, targetSlot);
            texture = null;
            setCameraRoll(nextRoll);
        } catch {
            texture?.destroy?.(true);

            if (isMountedRef.current) {
                simpleAlert(LocalizeText('camera.alert.too_much_stuff'), null, null, null, LocalizeText('generic.alert.title'));
            }
        } finally {
            isTakingPictureRef.current = false;
        }
    };

    const openRoll = () => {
        if (isTakingPictureRef.current) return;

        setSelectedPictureIndex(-1);
        setScreen('roll');
    };

    const backToLive = () => {
        setSelectedPictureIndex(-1);
        setScreen('live');
    };

    const backToRoll = () => setSelectedPictureIndex(-1);

    const pickSlot = (index: number) => {
        if (isTakingPictureRef.current) return;

        setActivePictureSlotIndex(index);

        if (cameraRoll[index]) {
            setSelectedPictureIndex(index);
        } else {
            setSelectedPictureIndex(-1);
            setScreen('live');
        }
    };

    const counter = (index: number) => localizeWithFallback('camera.roll.counter', `${index} / ${CAMERA_ROLL_LIMIT}`, ['index', 'max'], [String(index), String(CAMERA_ROLL_LIMIT)]);
    const closeButton = (
        <button type="button" className="nitro-camera-phone__round" aria-label={LocalizeText('generic.close')} onClick={onClose}>
            <CameraPhoneIcons.Close />
        </button>
    );
    const bodyVariant = isCheckout ? 'checkout' : isEditing ? 'edit' : selectedPicture ? 'photo' : screen;
    const frameBox = { top: FRAME_TOP, left: FRAME_LEFT, width: CAPTURE_SIZE, height: CAPTURE_SIZE };
    // Drawn for a monitor and zoomed down to the viewport it gets, like every card window.
    // The photo stays CAPTURE_SIZE room pixels: the frame then shows the centre of the shot.
    const zoom = useWindowFitZoom(phoneRef);
    // The photo is shown at room scale through the frame, exactly as the viewfinder showed it:
    // a zoomed-down phone crops the border of the shot instead of shrinking pixel art.
    const photoSide = CAPTURE_SIZE / zoom;
    const photoStyle = { width: photoSide, height: photoSide, margin: (CAPTURE_SIZE - photoSide) / 2 };

    return (
        <DraggableWindow uniqueKey={PEAR_PHONE_WINDOW_KEY} windowPosition={DraggableWindowPosition.TOP_CENTER} offsetTop={8}>
            <PearPhoneShell phoneRef={phoneRef} zoom={zoom} variant={bodyVariant} onHome={onHome}>
                {isLive && (
                    <>
                        <div className="nitro-camera-phone__scrim" aria-hidden="true" />
                        <div ref={frameRef} className="nitro-camera-phone__frame" aria-hidden="true" style={frameBox} />
                        <div ref={flashRef} className="nitro-camera-capture__flash" aria-hidden="true" />
                        <div className="nitro-camera-phone__title">{localizeWithFallback('camera.phone.title', HotelAppName('camera'))}</div>
                        <div className="nitro-camera-phone__counter">{counter(pictureCount)}</div>
                        <div className="nitro-camera-phone__controls">
                            {closeButton}
                            <button
                                type="button"
                                className="nitro-camera-phone__shutter"
                                aria-label={LocalizeText('camera.take.photo.button.tooltip')}
                                title={LocalizeText('camera.take.photo.button.tooltip')}
                                onClick={takePicture}
                            />
                            <button
                                type="button"
                                className={`nitro-camera-phone__thumb${lastPicture ? '' : ' nitro-camera-phone__thumb--empty'}`}
                                aria-label={localizeWithFallback('camera.roll.title', 'Photos')}
                                onClick={openRoll}
                            >
                                {lastPicture && <img alt="" src={lastPicture.imageUrl} />}
                            </button>
                        </div>
                    </>
                )}
                {!isLive && !selectedPicture && !isCheckout && (
                    <>
                        <div className="nitro-camera-phone__header">
                            <button type="button" className="nitro-camera-phone__back" aria-label={LocalizeText('generic.back')} onClick={backToLive}>
                                <CameraPhoneIcons.Chevron />
                            </button>
                            <span className="nitro-camera-phone__heading">{localizeWithFallback('camera.roll.title', 'Photos')}</span>
                            <span className="nitro-camera-phone__subheading">{counter(pictureCount)}</span>
                        </div>
                        <div className="nitro-camera-phone__grid">
                            {Array.from({ length: CAMERA_ROLL_LIMIT }, (_, index) => {
                                const picture = cameraRoll[index];

                                return (
                                    <button
                                        key={index}
                                        type="button"
                                        className={`nitro-camera-phone__tile${picture ? '' : ' nitro-camera-phone__tile--empty'}${index === activePictureSlotIndex ? ' nitro-camera-phone__tile--active' : ''}`}
                                        aria-label={picture ? LocalizeText('camera.editor.button.tooltip') : LocalizeText('camera.take.photo.button.tooltip')}
                                        onClick={() => pickSlot(index)}
                                    >
                                        {picture && <img alt="" src={picture.imageUrl} />}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="nitro-camera-phone__controls nitro-camera-phone__controls--start">{closeButton}</div>
                    </>
                )}
                {isCheckout && (
                    <CameraPhoneCheckoutScreen
                        base64Url={checkoutUrl}
                        price={price}
                        frameBox={frameBox}
                        photoStyle={photoStyle}
                        devicePixelRatio={devicePixelRatio}
                        onBack={onCheckoutBack}
                        onClose={onClose}
                    />
                )}
                {isEditing && (
                    <CameraPhoneEditScreen
                        picture={selectedPicture}
                        availableEffects={availableEffects}
                        myLevel={myLevel}
                        frameBox={frameBox}
                        photoStyle={photoStyle}
                        devicePixelRatio={devicePixelRatio}
                        onBack={onEditorCancel}
                        onClose={onClose}
                        onCheckout={onCheckout}
                    />
                )}
                {selectedPicture && !isEditing && !isCheckout && (
                    <>
                        <div className="nitro-camera-phone__header">
                            <button type="button" className="nitro-camera-phone__back" aria-label={LocalizeText('generic.back')} onClick={backToRoll}>
                                <CameraPhoneIcons.Chevron />
                            </button>
                            <span className="nitro-camera-phone__subheading">{counter(selectedPictureIndex + 1)}</span>
                        </div>
                        <CameraPhonePhoto src={selectedPicture.imageUrl} frameBox={frameBox} photoStyle={photoStyle} devicePixelRatio={devicePixelRatio} />
                        <div className="nitro-camera-phone__controls nitro-camera-phone__controls--actions">
                            {closeButton}
                            <button type="button" className="nitro-camera-phone__action nitro-camera-phone__action--edit" title={LocalizeText('camera.editor.button.tooltip')} onClick={onEdit}>
                                <CameraPhoneIcons.Sliders />
                                <span>{LocalizeText('camera.editor.button.text')}</span>
                            </button>
                            <button
                                type="button"
                                className="nitro-camera-phone__action"
                                title={LocalizeText('camera.delete.button.text')}
                                onClick={() => {
                                    if (!isTakingPictureRef.current) onDelete();
                                }}
                            >
                                <CameraPhoneIcons.Trash />
                                <span>{LocalizeText('camera.delete.button.text')}</span>
                            </button>
                        </div>
                    </>
                )}
            </PearPhoneShell>
        </DraggableWindow>
    );
};
