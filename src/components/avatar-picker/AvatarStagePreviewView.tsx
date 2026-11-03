import { GetRoomEngine, IRoomPreviewAnchor, RoomObjectVariable, RoomPreviewer } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import previewBackdrop from '../../assets/images/catalog/preview-backdrop.webp';
import { LayoutRoomPreviewerView } from '../../common';

interface AvatarStagePreviewViewProps {
    figure: string;
    gender: string;
    direction: number;
    effect?: number;
    handItem?: number;
    height?: number;
}

// The hotel sign hangs on the right wall of the picture, the plant below it: a tall
// stage keeps that side in view and lets the wall lights breathe above the avatar.
const STAGE_FOCUS = { x: 1, y: 0.35 };
// Engine canvas offset at scale 1: the avatar stands on the floor left of the sign,
// clear of both the sign and the caption under his feet.
const STAGE_ANCHOR: IRoomPreviewAnchor = { x: -20, y: 45 };
// Avatar magnification on screen; the canvas is drawn at the stage resolution so
// the photo behind him stays sharp, so the engine scale is this times that ratio.
const AVATAR_SCALE = 2;

// Never below 2: at 1 the 1152px photo is squeezed into 300px with nearest
// sampling and the canvas is painted pixelated, which is what a 1:1 monitor saw.
// At 2 the photo is drawn near its own size and the browser downsamples smoothly;
// the avatar keeps an integer ratio (4 engine px per 2 screen px), so he stays crisp.
const STAGE_MIN_RESOLUTION = 2;

const deviceResolution = () => Math.min(3, Math.max(STAGE_MIN_RESOLUTION, window.devicePixelRatio || 1));

/**
 * The user's avatar on the catalog stage: no walls or floor, the fixed anchor of
 * the offer preview and the avatar drawn at 2x over a picture that is not
 * magnified with him, so the sign stays in the frame. The stage picture goes in
 * the canvas, as the catalog and the inventory do: a colour lays an opaque
 * sprite under the room, so a picture behind the canvas would never show.
 */
export const AvatarStagePreviewView: FC<AvatarStagePreviewViewProps> = (props) => {
    const { figure = '', gender = 'M', direction = 4, effect = 0, handItem = 0, height = 280 } = props;
    const [roomPreviewer, setRoomPreviewer] = useState<RoomPreviewer>(null);
    const [resolution] = useState<number>(deviceResolution);

    useEffect(() => {
        const previewer = new RoomPreviewer(GetRoomEngine(), ++RoomPreviewer.PREVIEW_COUNTER);

        previewer.backgroundColor = null;
        previewer.backgroundImageFollowsZoom = false;
        previewer.backgroundImageFocus = STAGE_FOCUS;
        previewer.backgroundImageUrl = previewBackdrop;

        setRoomPreviewer(previewer);

        return () => previewer.dispose();
    }, []);

    useEffect(() => {
        if (!roomPreviewer || !figure) return;

        roomPreviewer.reset(false);
        roomPreviewer.previewAnchor = STAGE_ANCHOR;
        roomPreviewer.centerPreviewObject = false;
        roomPreviewer.previewCanvasScale = AVATAR_SCALE * resolution;
        roomPreviewer.updateRoomWallsAndFloorVisibility(false, false);
        roomPreviewer.addAvatarIntoRoom(figure, 0);
        roomPreviewer.updateObjectUserFigure(figure, gender);
        roomPreviewer.zoomIn();
    }, [roomPreviewer, figure, gender, resolution]);

    useEffect(() => {
        if (!roomPreviewer || !figure) return;

        roomPreviewer.updateUserEffect(effect);
    }, [roomPreviewer, figure, effect]);

    useEffect(() => {
        if (!roomPreviewer || !figure) return;

        roomPreviewer.updateObjectUserAction(RoomObjectVariable.FIGURE_CARRY_OBJECT, handItem);
    }, [roomPreviewer, figure, handItem]);

    useEffect(() => {
        if (!roomPreviewer || !figure) return;

        roomPreviewer.updateAvatarDirection(direction, direction);
    }, [roomPreviewer, figure, direction]);

    if (!roomPreviewer) return null;

    return <LayoutRoomPreviewerView roomPreviewer={roomPreviewer} height={height} resolution={resolution} />;
};
