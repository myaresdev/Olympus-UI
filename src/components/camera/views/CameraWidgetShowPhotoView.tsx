import { GetRoomEngine, RoomObjectCategory, RoomObjectVariable } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { GetUserProfile, IPhotoData, LocalizeText } from '../../../api';
import { PearPhoneIcons as CameraPhoneIcons } from '../../../common/phone/PearPhoneIcons';

export interface CameraWidgetShowPhotoViewProps {
    currentIndex: number;
    currentPhotos: IPhotoData[];
    onClick?: () => void;
}

const getOwner = (roomId: number, objectId: number): { id: number; name: string } => {
    const roomObject = GetRoomEngine().getRoomObject(roomId, objectId, RoomObjectCategory.WALL);
    if (!roomObject) return null;
    return {
        id: roomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_OWNER_ID),
        name: roomObject.model.getValue<string>(RoomObjectVariable.FURNITURE_OWNER_NAME)
    };
};

export const CameraWidgetShowPhotoView: FC<CameraWidgetShowPhotoViewProps> = (props) => {
    const { currentIndex = -1, currentPhotos = null, onClick = null } = props;
    const [imageIndex, setImageIndex] = useState(0);

    const currentImage = currentPhotos && currentPhotos.length ? currentPhotos[imageIndex] : null;
    const hasMany = !!currentPhotos && currentPhotos.length > 1;

    const step = (delta: number) => {
        setImageIndex((prevValue) => (prevValue + delta + currentPhotos.length) % currentPhotos.length);
    };

    useEffect(() => {
        setImageIndex(currentIndex);
    }, [currentIndex]);

    if (!currentImage) return null;

    const owner = getOwner(currentImage.s, Number(currentImage.u));
    const ownerId = owner?.id ?? currentImage.oi;
    const ownerName = owner?.name || currentImage.o || currentImage.n || '';
    const date = new Date(currentImage.t * 1000).toLocaleDateString();

    return (
        <div className="nitro-photo-viewer">
            <div
                className="nitro-photo-viewer__photo"
                style={currentImage.w ? { backgroundImage: `url(${currentImage.w})` } : undefined}
                onClick={onClick}
            >
                {!currentImage.w && <span className="nitro-photo-viewer__loading">{LocalizeText('camera.loading')}</span>}
            </div>
            {!!currentImage.m && <div className="nitro-photo-viewer__caption">{currentImage.m}</div>}
            <div className="nitro-photo-viewer__bar">
                {hasMany && (
                    <button type="button" className="nitro-photo-viewer__nav" aria-label={LocalizeText('badge_leaderboard.previous')} onClick={() => step(-1)}>
                        <CameraPhoneIcons.Chevron />
                    </button>
                )}
                <div className="nitro-photo-viewer__chip">
                    <button type="button" className="nitro-photo-viewer__owner" disabled={!ownerId} onClick={() => GetUserProfile(Number(ownerId))}>
                        {ownerName}
                    </button>
                    <span className="nitro-photo-viewer__date">{date}</span>
                </div>
                {hasMany && (
                    <button type="button" className="nitro-photo-viewer__nav nitro-photo-viewer__nav--next" aria-label={LocalizeText('badge_leaderboard.next')} onClick={() => step(1)}>
                        <CameraPhoneIcons.Chevron />
                    </button>
                )}
            </div>
        </div>
    );
};
