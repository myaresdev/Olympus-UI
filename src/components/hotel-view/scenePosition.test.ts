import { describe, expect, it } from 'vitest';
import {
    isScenePositionPlaced,
    SCENE_HEIGHT,
    SCENE_LAYER_DEFAULTS,
    SCENE_POSITION_MAX_Y,
    SCENE_POSITION_MIN_X,
    SCENE_WIDTH,
    scenePositionFromBox,
    scenePositionStyle
} from './scenePosition';

describe('scenePositionStyle', () => {
    it('pins each layer to its own canvas edge at the default position', () => {
        expect(scenePositionStyle('left', SCENE_LAYER_DEFAULTS.left)).toMatchObject({ left: '0px', bottom: '0px', right: 'auto', top: 'auto' });
        expect(scenePositionStyle('right', SCENE_LAYER_DEFAULTS.right)).toMatchObject({ right: '0px', bottom: '0px', left: 'auto', top: 'auto' });
        expect(scenePositionStyle('drape', SCENE_LAYER_DEFAULTS.drape)).toMatchObject({ left: '0px', top: '0px', right: 'auto', bottom: 'auto' });
        expect(scenePositionStyle('avatar', SCENE_LAYER_DEFAULTS.avatar)).toMatchObject({ left: '109px', bottom: '37px' });
    });

    it('uses canvas pixels only, never a percentage of the viewport or a transform', () => {
        const style = scenePositionStyle('left', { x: 300, y: 700 });

        expect(style).toMatchObject({ left: '300px', bottom: `${SCENE_HEIGHT - 700}px`, transform: 'none' });
        expect(JSON.stringify(style)).not.toContain('%');
    });

    it('lets artwork spill outside the canvas into the side bands or below the floor', () => {
        expect(scenePositionStyle('left', { x: -150, y: SCENE_HEIGHT + 200 })).toMatchObject({ left: '-150px', bottom: '-200px' });
        expect(scenePositionStyle('right', { x: SCENE_WIDTH + 90, y: SCENE_HEIGHT })).toMatchObject({ right: '-90px' });
    });

    it('clamps runaway values to the drag bounds', () => {
        expect(scenePositionStyle('drape', { x: -99999, y: 99999 })).toMatchObject({ left: `${SCENE_POSITION_MIN_X}px`, top: `${SCENE_POSITION_MAX_Y}px` });
    });
});

describe('scenePositionFromBox', () => {
    it('stores the anchored corner of the dragged box', () => {
        expect(scenePositionFromBox('left', { left: 40, top: 300, width: 500, height: 400 })).toEqual({ x: 40, y: 700 });
        expect(scenePositionFromBox('right', { left: 600, top: 300, width: 500, height: 400 })).toEqual({ x: 1100, y: 700 });
        expect(scenePositionFromBox('drape', { left: 40, top: 12, width: 500, height: 400 })).toEqual({ x: 40, y: 12 });
    });

    it('round-trips through scenePositionStyle', () => {
        const box = { left: -120, top: 522, width: 640, height: 480 };
        const stored = scenePositionFromBox('left', box);

        expect(scenePositionStyle('left', stored)).toMatchObject({ left: '-120px', bottom: `${SCENE_HEIGHT - (522 + 480)}px` });
    });

    it('measures right-anchored layers from the right edge of a scene wider than the stage', () => {
        const sceneWidth = SCENE_WIDTH + 552;
        const flushRight = { left: sceneWidth - 500, top: 300, width: 500, height: 400 };

        expect(scenePositionFromBox('right', flushRight, sceneWidth)).toEqual({ x: SCENE_WIDTH, y: 700 });
        expect(scenePositionFromBox('right', { ...flushRight, left: flushRight.left + 100 }, sceneWidth)).toEqual({ x: SCENE_WIDTH + 100, y: 700 });
        expect(scenePositionFromBox('drape', { left: -54, top: -4, width: 500, height: 400 }, sceneWidth)).toEqual({ x: -54, y: -4 });
    });

    it('rounds to whole canvas pixels', () => {
        expect(scenePositionFromBox('drape', { left: 10.6, top: 3.2, width: 1, height: 1 })).toEqual({ x: 11, y: 3 });
    });
});

describe('isScenePositionPlaced', () => {
    it('treats -1/-1 as the CSS default and anything else as placed', () => {
        expect(isScenePositionPlaced({ x: -1, y: -1 })).toBe(false);
        expect(isScenePositionPlaced({ x: 0, y: 0 })).toBe(true);
        expect(isScenePositionPlaced({ x: -150, y: 900 })).toBe(true);
        expect(isScenePositionPlaced({ x: Number.NaN, y: 0 })).toBe(false);
    });
});
