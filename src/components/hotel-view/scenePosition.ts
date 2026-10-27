import type { CSSProperties } from 'react';

export type HotelViewSceneLayer = 'left' | 'right' | 'drape' | 'avatar';

export interface ScenePosition {
    x: number;
    y: number;
}

export interface SceneBox {
    left: number;
    top: number;
    width: number;
    height: number;
}

interface SceneAnchor {
    horizontal: 'left' | 'right';
    vertical: 'top' | 'bottom';
}

// The stage is one fixed 1172x822 canvas scaled uniformly and centred in the viewport. The
// scene layers share its scale and height, but their canvas spans the full screen width:
// a horizontal position is measured from the screen edge the layer hangs from, so a
// composition judged once holds on every aspect ratio instead of sliding with the bands.
// Right-anchored layers keep the SCENE_WIDTH reference: x = SCENE_WIDTH is flush right.
export const SCENE_WIDTH = 1172;
export const SCENE_HEIGHT = 822;

// How far a layer may be dragged or slid outside the canvas.
export const SCENE_POSITION_MIN_X = -SCENE_WIDTH;
export const SCENE_POSITION_MAX_X = SCENE_WIDTH * 2;
export const SCENE_POSITION_MIN_Y = -SCENE_HEIGHT;
export const SCENE_POSITION_MAX_Y = SCENE_HEIGHT * 2;

// A stored position names the corner the artwork naturally hangs from: the base of the
// side images and the avatar, the top of the drape. That corner, not the top-left, is
// what stays put when the image is scaled.
export const SCENE_LAYER_ANCHORS: Record<HotelViewSceneLayer, SceneAnchor> = {
    left: { horizontal: 'left', vertical: 'bottom' },
    right: { horizontal: 'right', vertical: 'bottom' },
    drape: { horizontal: 'left', vertical: 'top' },
    avatar: { horizontal: 'left', vertical: 'bottom' }
};

// Canvas pixels of the anchored corner; mirrors the CSS fallbacks of each .hotelview-edge-*.
export const SCENE_LAYER_DEFAULTS: Record<HotelViewSceneLayer, ScenePosition> = {
    left: { x: 0, y: SCENE_HEIGHT },
    right: { x: SCENE_WIDTH, y: SCENE_HEIGHT },
    drape: { x: 0, y: 0 },
    avatar: { x: 109, y: SCENE_HEIGHT - 37 }
};

// The plugin stores -1/-1 for "never placed": the CSS default applies.
export const isScenePositionPlaced = (position: ScenePosition) =>
    Number.isFinite(position.x) && Number.isFinite(position.y) && !(position.x === -1 && position.y === -1);

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const clampScenePosition = (position: ScenePosition): ScenePosition => ({
    x: clamp(Math.round(position.x), SCENE_POSITION_MIN_X, SCENE_POSITION_MAX_X),
    y: clamp(Math.round(position.y), SCENE_POSITION_MIN_Y, SCENE_POSITION_MAX_Y)
});

export const scenePositionStyle = (layer: HotelViewSceneLayer, position: ScenePosition): CSSProperties => {
    const anchor = SCENE_LAYER_ANCHORS[layer];
    const { x, y } = clampScenePosition(position);

    return {
        left: anchor.horizontal === 'left' ? `${x}px` : 'auto',
        right: anchor.horizontal === 'right' ? `${SCENE_WIDTH - x}px` : 'auto',
        top: anchor.vertical === 'top' ? `${y}px` : 'auto',
        bottom: anchor.vertical === 'bottom' ? `${SCENE_HEIGHT - y}px` : 'auto',
        transform: 'none'
    };
};

// Converts a dragged box (top-left corner in scene pixels, on a scene canvas `sceneWidth`
// wide) into the stored anchor corner.
export const scenePositionFromBox = (layer: HotelViewSceneLayer, box: SceneBox, sceneWidth = SCENE_WIDTH): ScenePosition => {
    const anchor = SCENE_LAYER_ANCHORS[layer];

    return clampScenePosition({
        x: anchor.horizontal === 'left' ? box.left : box.left + box.width - (sceneWidth - SCENE_WIDTH),
        y: anchor.vertical === 'top' ? box.top : box.top + box.height
    });
};
