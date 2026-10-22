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

export interface SceneSize {
    width: number;
    height: number;
}

interface SceneAnchor {
    horizontal: 'left' | 'right';
    vertical: 'top' | 'bottom';
}

// Edge artwork is pinned to the side it belongs to and offset from there as a fraction
// of the CONTAINER (permille, 0-1000). Measuring against the container rather than the
// free space left over by the image keeps one stored value meaning the same thing on
// every screen: a drawing taller than a laptop viewport but shorter than a desktop one
// still rests at the same relative height, and a slider step moves it the same way on
// both. (Interpolating between top-flush and bottom-flush flips direction as soon as
// the image outgrows the container.)
export const SCENE_LAYER_ANCHORS: Record<HotelViewSceneLayer, SceneAnchor> = {
    left: { horizontal: 'left', vertical: 'bottom' },
    right: { horizontal: 'right', vertical: 'bottom' },
    drape: { horizontal: 'left', vertical: 'top' },
    avatar: { horizontal: 'left', vertical: 'bottom' }
};

// x grows to the right and y grows downwards for every layer, whatever its anchor.
export const SCENE_LAYER_DEFAULTS: Record<HotelViewSceneLayer, ScenePosition> = {
    left: { x: 0, y: 1000 },
    right: { x: 1000, y: 1000 },
    drape: { x: 0, y: 0 },
    // Matches .hotelview-edge-avatar: 109px in, 37px up, on a 1920x1080 view.
    avatar: { x: 57, y: 966 }
};

// 1000 = flush with the anchored side. Vertically the range runs on past it so artwork
// taller than the viewport can sink below the floor and show its upper part.
export const SCENE_POSITION_MAX = 1000;
export const SCENE_POSITION_Y_MAX = 1500;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const percent = (permille: number) => `${permille / 10}%`;

export const scenePositionStyle = (layer: HotelViewSceneLayer, position: ScenePosition): CSSProperties => {
    const anchor = SCENE_LAYER_ANCHORS[layer];
    const x = clamp(position.x, 0, SCENE_POSITION_MAX);
    const y = clamp(position.y, 0, SCENE_POSITION_Y_MAX);

    return {
        left: anchor.horizontal === 'left' ? percent(x) : 'auto',
        right: anchor.horizontal === 'right' ? percent(SCENE_POSITION_MAX - x) : 'auto',
        top: anchor.vertical === 'top' ? percent(y) : 'auto',
        bottom: anchor.vertical === 'bottom' ? percent(SCENE_POSITION_MAX - y) : 'auto',
        transform: 'none'
    };
};

// Converts a dragged box (top-left corner relative to the container, in container pixels)
// into the stored permille. The box is kept between its two flush positions: fully inside
// the container when it fits, and between bottom-flush and top-flush when it is larger.
export const scenePositionFromPixels = (layer: HotelViewSceneLayer, box: SceneBox, container: SceneSize): ScenePosition => {
    const anchor = SCENE_LAYER_ANCHORS[layer];
    const left = clamp(box.left, Math.min(0, container.width - box.width), Math.max(0, container.width - box.width));
    const top = clamp(box.top, Math.min(0, container.height - box.height), Math.max(0, container.height - box.height));
    const offsetX = anchor.horizontal === 'left' ? left : container.width - (left + box.width);
    const offsetY = anchor.vertical === 'top' ? top : container.height - (top + box.height);
    const permille = (offset: number, size: number) => (size > 0 ? Math.round((offset / size) * SCENE_POSITION_MAX) : 0);
    const x = permille(offsetX, container.width);
    const y = permille(offsetY, container.height);

    return {
        x: clamp(anchor.horizontal === 'left' ? x : SCENE_POSITION_MAX - x, 0, SCENE_POSITION_MAX),
        y: clamp(anchor.vertical === 'top' ? y : SCENE_POSITION_MAX - y, 0, SCENE_POSITION_Y_MAX)
    };
};
