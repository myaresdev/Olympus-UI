import {
    AddLinkEventTracker,
    GetRoomEngine,
    GetSessionDataManager,
    ILinkEventTracker,
    RemoveLinkEventTracker,
    RoomEngineEvent,
    RoomGeometry,
    RoomSessionEvent
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { GetConfigurationValue, LocalizeText } from '../../api';
import { useAchievements, useCamera, useNitroEvent, useNotification, useRoom } from '../../hooks';
import { closePearPhone, getPearPhoneApp, openPearPhoneApp, usePearPhoneStore } from '../../state/pearPhone';
import { getCameraAchievementLevel } from './CameraAirUtilities';
import { CameraWidgetCaptureView } from './views/CameraWidgetCaptureView';

const MODE_NONE: number = 0;
const MODE_CAPTURE: number = 1;
const MODE_EDITOR: number = 2;
const MODE_CHECKOUT: number = 3;
const CAMERA_CANVAS_ID = 1;
const DEFAULT_ROOM_ZOOM = 1;
const ROOM_ZOOM_EPSILON = 0.001;

const getLogicalRoomZoom = (roomId: number): number => {
    const roomEngine = GetRoomEngine();
    const displayScale = roomEngine.getRoomInstanceRenderingCanvasScale(roomId, CAMERA_CANVAS_ID);
    const geometry = roomEngine.getRoomInstanceGeometry(roomId, CAMERA_CANVAS_ID);
    const geometryScale = geometry?.scale ?? RoomGeometry.SCALE_ZOOMED_IN;

    return displayScale * (geometryScale / RoomGeometry.SCALE_ZOOMED_IN);
};

const isDefaultRoomZoom = (roomId: number): boolean => Math.abs(getLogicalRoomZoom(roomId) - DEFAULT_ROOM_ZOOM) <= ROOM_ZOOM_EPSILON;

export const CameraWidgetView: FC<{}> = (props) => {
    const [mode, setMode] = useState<number>(MODE_NONE);
    const [base64Url, setSavedPictureUrl] = useState<string>(null);
    const {
        availableEffects = [],
        selectedPictureIndex = -1,
        setSelectedPictureIndex = null,
        setActivePictureSlotIndex = null,
        cameraRoll = Array(5).fill(null),
        setCameraRoll = null,
        price = { credits: 0, duckets: 0, publishDucketPrice: 0 }
    } = useCamera();
    const { achievementCategories = [] } = useAchievements();
    const { simpleAlert = null } = useNotification();
    const { roomSession = null } = useRoom();
    const phoneApp = usePearPhoneStore((state) => state.app);

    const myLevel = useMemo(() => getCameraAchievementLevel(achievementCategories), [achievementCategories]);

    const openCamera = useCallback((): boolean => {
        if (!roomSession) return false;

        if (!isDefaultRoomZoom(roomSession.roomId)) {
            simpleAlert(LocalizeText('camera.zoom.missing.body'), null, null, null, LocalizeText('camera.zoom.missing.header'));
            return false;
        }

        setSelectedPictureIndex(-1);
        setMode(MODE_CAPTURE);
        openPearPhoneApp('camera');

        return true;
    }, [roomSession, setSelectedPictureIndex, simpleAlert]);

    // Puts the camera down. The phone is released only while it still runs the camera:
    // when another app took it over, that app now owns the phone.
    const closeCamera = useCallback(() => {
        setSelectedPictureIndex(-1);
        setMode(MODE_NONE);
        if (getPearPhoneApp() === 'camera') closePearPhone();
    }, [setSelectedPictureIndex]);

    const processAction = (type: string) => {
        switch (type) {
            case 'close':
                closeCamera();
                return;
            case 'edit':
                if (selectedPictureIndex < 0 || !cameraRoll[selectedPictureIndex]) return;

                if (!GetConfigurationValue<boolean>('camera.effects.enabled', true)) {
                    checkoutPictureUrl(cameraRoll[selectedPictureIndex].imageUrl);
                    return;
                }

                setMode(MODE_EDITOR);
                return;
            case 'delete':
                if (selectedPictureIndex < 0) return;

                cameraRoll[selectedPictureIndex]?.texture?.destroy?.(true);
                setCameraRoll((previous) => previous.map((picture, index) => (index === selectedPictureIndex ? null : picture)));
                setActivePictureSlotIndex(selectedPictureIndex);
                // AIR returns to the live viewfinder after deleting the selected
                // roll slot; it never previews whichever photo shifted into it.
                setSelectedPictureIndex(-1);
                return;
            case 'editor_cancel':
                // Back from the edit or checkout screen lands on the photograph it started from.
                if (mode === MODE_EDITOR || mode === MODE_CHECKOUT) setMode(MODE_CAPTURE);
                else openCamera();
                return;
        }
    };

    const checkoutPictureUrl = (pictureUrl: string) => {
        if (GetSessionDataManager().isSafetyLocked) {
            simpleAlert(LocalizeText('notifications.text.safety_locked'), null, null, null, LocalizeText('generic.alert.title'));

            // With effects disabled AIR enters the (headless) lab directly from
            // the viewfinder, then disposes it when the safety check refuses
            // checkout. There is no editor window to return to in that path.
            if (!GetConfigurationValue<boolean>('camera.effects.enabled', true)) closeCamera();

            return;
        }

        setSavedPictureUrl(pictureUrl);
        setMode(MODE_CHECKOUT);
    };

    useNitroEvent<RoomSessionEvent>(RoomSessionEvent.ENDED, (event) => closeCamera());

    useNitroEvent<RoomEngineEvent>(RoomEngineEvent.ROOM_ZOOMED, (event) => {
        if (!roomSession || event.roomId !== roomSession.roomId || isDefaultRoomZoom(event.roomId)) return;

        closeCamera();
    });

    // One phone, one app: the launcher hands the phone to the camera (back to the
    // launcher if there is no room to shoot in), any other app takes it away.
    useEffect(() => {
        if (phoneApp === 'camera') {
            if (mode === MODE_NONE && !openCamera()) openPearPhoneApp('home');

            return;
        }

        if (mode !== MODE_NONE) {
            setSelectedPictureIndex(-1);
            setMode(MODE_NONE);
        }
    }, [phoneApp, mode, openCamera, setSelectedPictureIndex]);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        openCamera();
                        return;
                    case 'hide':
                        closeCamera();
                        return;
                    case 'toggle':
                        if (mode === MODE_NONE) openCamera();
                        else closeCamera();
                        return;
                }
            },
            eventUrlPrefix: 'camera/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [mode, openCamera, closeCamera]);

    if (mode === MODE_NONE) return null;

    return (
        <CameraWidgetCaptureView
            editing={mode === MODE_EDITOR}
            availableEffects={availableEffects}
            myLevel={myLevel}
            checkoutUrl={mode === MODE_CHECKOUT ? base64Url : null}
            price={price}
            onClose={() => processAction('close')}
            onDelete={() => processAction('delete')}
            onEdit={() => processAction('edit')}
            onEditorCancel={() => processAction('editor_cancel')}
            onCheckout={checkoutPictureUrl}
            onCheckoutBack={() => processAction('editor_cancel')}
            onHome={() => openPearPhoneApp('home')}
        />
    );
};
