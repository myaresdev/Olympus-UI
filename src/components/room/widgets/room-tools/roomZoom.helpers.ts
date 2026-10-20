import { GetRoomEngine, RoomGeometry } from '@olympus/renderer';
import { GetConfigurationValue } from '../../../../api';

export const ROOM_ZOOM_SCALES = [0.5, 1, 2, 4] as const;

/**
 * Below 1x the room is the zoom-1 scene drawn at half size (the renderer
 * averages each sprite down), so it looks like zoom 1 only smaller. The
 * size-32 geometry with its own hand-drawn sprites, which only part of the
 * furni still ship, stays available behind this key.
 */
export const usesNativeZoomedOutSprites = (): boolean => GetConfigurationValue<boolean>('room.zoom.out.native_sprites', false) === true;

export const applyRoomZoom = (roomId: number, logicalScale: number, isFlipForced: boolean = false): void => {
    if (isFlipForced) {
        GetRoomEngine().setRoomInstanceRenderingCanvasScale(roomId, 1, logicalScale, null, null, true);
        return;
    }

    const geometry = GetRoomEngine().getRoomInstanceGeometry(roomId, 1);
    const wantZoomedOutGeometry = logicalScale < 1 && usesNativeZoomedOutSprites();

    if (geometry) {
        if (wantZoomedOutGeometry) geometry.performZoomOut();
        else geometry.performZoomIn();
    }

    const displayScale = wantZoomedOutGeometry ? logicalScale * (RoomGeometry.SCALE_ZOOMED_IN / RoomGeometry.SCALE_ZOOMED_OUT) : logicalScale;

    GetRoomEngine().setRoomInstanceRenderingCanvasScale(roomId, 1, displayScale);
};

export const getRoomZoomLevel = (scale: number): number => {
    if (!Number.isFinite(scale)) return 1;

    const closestIndex = ROOM_ZOOM_SCALES.reduce((closest, candidate, index) => {
        return Math.abs(candidate - scale) < Math.abs(ROOM_ZOOM_SCALES[closest] - scale) ? index : closest;
    }, 0);

    return closestIndex;
};

export const getRoomZoomScale = (level: number): number => ROOM_ZOOM_SCALES[Math.max(0, Math.min(ROOM_ZOOM_SCALES.length - 1, Math.round(level)))];

export const stepRoomZoom = (currentScale: number, direction: -1 | 1): number => getRoomZoomScale(getRoomZoomLevel(currentScale) + direction);
