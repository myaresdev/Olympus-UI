import { GetRoomEngine, NitroTexture } from '@olympus/renderer';
import { FC, useEffect, useRef, useState } from 'react';
import { FaCamera, FaTimes } from 'react-icons/fa';
import { blitRoomCanvasToViewfinder, getViewfinderRoomFrame, LocalizeText, PlaySound, SoundNames } from '../../api';
import { DraggableWindow } from '../draggable-window';

interface LayoutMiniCameraViewProps {
    roomId: number;
    textureReceiver: (texture: NitroTexture) => Promise<void>;
    onClose: () => void;
    isSaving?: boolean;
}

/* AIR framed a 110px shot; the flat room info shows the thumbnail at 220px,
   so the viewfinder frames 220px of room and the saved picture is 1:1 with it. */
export const ROOM_THUMBNAIL_SIZE = 220;

export const LayoutMiniCameraView: FC<LayoutMiniCameraViewProps> = (props) => {
    const { roomId = -1, textureReceiver = null, onClose = null, isSaving = false } = props;
    const elementRef = useRef<HTMLCanvasElement>(null);
    const [isCapturing, setIsCapturing] = useState(false);

    useEffect(() => {
        let frame = 0;
        let last = 0;
        const tick = (now: number) => {
            if (now - last >= 1000 / 24) {
                last = now;
                blitRoomCanvasToViewfinder(elementRef.current, ROOM_THUMBNAIL_SIZE, ROOM_THUMBNAIL_SIZE);
            }
            frame = window.requestAnimationFrame(tick);
        };

        frame = window.requestAnimationFrame(tick);

        return () => window.cancelAnimationFrame(frame);
    }, []);

    const takePicture = async () => {
        if (isCapturing || isSaving) return;

        const frame = getViewfinderRoomFrame(elementRef.current, ROOM_THUMBNAIL_SIZE, ROOM_THUMBNAIL_SIZE);

        if (!frame) return;

        setIsCapturing(true);
        PlaySound(SoundNames.CAMERA_SHUTTER);

        try {
            await textureReceiver(GetRoomEngine().createTextureFromRoom(roomId, 1, frame));
        } finally {
            setIsCapturing(false);
        }
    };

    const isBusy = isCapturing || isSaving;

    return (
        <DraggableWindow handleSelector=".nitro-room-thumbnail-camera__handle">
            <div className="nitro-room-thumbnail-camera" role="dialog" aria-label={LocalizeText('navigator.thumbnail.camera.title')} aria-busy={isBusy}>
                <div className="nitro-room-thumbnail-camera__handle">
                    <FaCamera />
                    <span>{LocalizeText('navigator.thumbnail.camera.title')}</span>
                </div>
                <div className="nitro-room-thumbnail-camera__frame">
                    <canvas
                        ref={elementRef}
                        className="nitro-camera-viewfinder nitro-room-thumbnail-camera__viewfinder pointer-events-none"
                        width={ROOM_THUMBNAIL_SIZE}
                        height={ROOM_THUMBNAIL_SIZE}
                    />
                    <span className="nitro-room-thumbnail-camera__guide" aria-hidden="true" />
                </div>
                <div className="nitro-room-thumbnail-camera__actions">
                    <button type="button" className="nitro-room-thumbnail-camera__button" disabled={isBusy} onClick={onClose}>
                        <FaTimes />
                        <span>{LocalizeText('cancel')}</span>
                    </button>
                    <button type="button" className="nitro-room-thumbnail-camera__button nitro-room-thumbnail-camera__button--save" disabled={isBusy} onClick={takePicture}>
                        <FaCamera />
                        <span>{LocalizeText('navigator.thumbeditor.save')}</span>
                    </button>
                </div>
            </div>
        </DraggableWindow>
    );
};
