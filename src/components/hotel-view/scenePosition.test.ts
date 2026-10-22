import { describe, expect, it } from 'vitest';
import { SCENE_LAYER_DEFAULTS, SCENE_POSITION_Y_MAX, scenePositionFromPixels, scenePositionStyle } from './scenePosition';

const LAPTOP = { width: 1366, height: 768 };
const DESKTOP = { width: 2560, height: 1440 };
const TALL_ART = { width: 600, height: 1100 };

describe('scenePositionStyle', () => {
    it('pins each layer to its own side at the default position', () => {
        expect(scenePositionStyle('left', SCENE_LAYER_DEFAULTS.left)).toMatchObject({ left: '0%', bottom: '0%', right: 'auto', top: 'auto' });
        expect(scenePositionStyle('right', SCENE_LAYER_DEFAULTS.right)).toMatchObject({ right: '0%', bottom: '0%', left: 'auto', top: 'auto' });
        expect(scenePositionStyle('drape', SCENE_LAYER_DEFAULTS.drape)).toMatchObject({ left: '0%', top: '0%', right: 'auto', bottom: 'auto' });
    });

    it('never relies on a percentage transform of the image itself', () => {
        expect(scenePositionStyle('left', { x: 300, y: 700 }).transform).toBe('none');
    });

    it('moves bottom-anchored artwork up when y shrinks, measured against the container', () => {
        expect(scenePositionStyle('left', { x: 0, y: 900 })).toMatchObject({ bottom: '10%' });
        expect(scenePositionStyle('right', { x: 950, y: 500 })).toMatchObject({ right: '5%', bottom: '50%' });
        expect(scenePositionStyle('drape', { x: 200, y: 100 })).toMatchObject({ left: '20%', top: '10%' });
    });

    it('keeps the avatar default where the CSS puts it on a 1920x1080 view', () => {
        const style = scenePositionStyle('avatar', SCENE_LAYER_DEFAULTS.avatar);

        expect(Math.round((Number.parseFloat(String(style.left)) / 100) * 1920)).toBe(109);
        expect(Math.round((Number.parseFloat(String(style.bottom)) / 100) * 1080)).toBe(37);
    });

    it('lets bottom-anchored artwork sink below the floor past y=1000', () => {
        expect(scenePositionStyle('left', { x: 0, y: 1300 })).toMatchObject({ bottom: '-30%' });
        expect(scenePositionStyle('left', { x: -50, y: SCENE_POSITION_Y_MAX + 900 })).toMatchObject({
            left: '0%',
            bottom: `-${(SCENE_POSITION_Y_MAX - 1000) / 10}%`
        });
    });
});

describe('scenePositionFromPixels', () => {
    it('reads a bottom-flush image as y=1000 whether it fits the container or not', () => {
        expect(scenePositionFromPixels('left', { ...TALL_ART, left: 0, top: LAPTOP.height - TALL_ART.height }, LAPTOP).y).toBe(1000);
        expect(scenePositionFromPixels('left', { ...TALL_ART, left: 0, top: DESKTOP.height - TALL_ART.height }, DESKTOP).y).toBe(1000);
    });

    it('raising the image lowers y on both screen sizes', () => {
        const raisedOnLaptop = scenePositionFromPixels('left', { ...TALL_ART, left: 0, top: -400 }, LAPTOP);
        const raisedOnDesktop = scenePositionFromPixels('left', { ...TALL_ART, left: 0, top: 200 }, DESKTOP);

        expect(raisedOnLaptop.y).toBeLessThanOrEqual(1000);
        expect(raisedOnDesktop.y).toBeLessThan(1000);
        expect(raisedOnDesktop.y).toBe(1000 - Math.round(((DESKTOP.height - 200 - TALL_ART.height) / DESKTOP.height) * 1000));
    });

    it('keeps an image that fits fully inside the container', () => {
        const art = { width: 400, height: 300 };

        expect(scenePositionFromPixels('right', { ...art, left: 5000, top: -900 }, DESKTOP)).toEqual({
            x: 1000,
            y: 1000 - Math.round(((DESKTOP.height - 300) / DESKTOP.height) * 1000)
        });
        expect(scenePositionFromPixels('drape', { ...art, left: -80, top: 9000 }, DESKTOP)).toEqual({ x: 0, y: 1000 - Math.round((300 / 1440) * 1000) });
    });

    it('lets an image taller than the container travel between bottom-flush and top-flush', () => {
        expect(scenePositionFromPixels('left', { ...TALL_ART, left: 0, top: -2000 }, LAPTOP).y).toBe(1000);
        expect(scenePositionFromPixels('left', { ...TALL_ART, left: 0, top: 2000 }, LAPTOP).y).toBe(
            1000 + Math.round(((TALL_ART.height - LAPTOP.height) / LAPTOP.height) * 1000)
        );
        expect(scenePositionFromPixels('drape', { ...TALL_ART, left: 0, top: 2000 }, LAPTOP).y).toBe(0);
    });

    it('round-trips with scenePositionStyle at the same container size', () => {
        const stored = scenePositionFromPixels('right', { width: 500, height: 400, left: 1800, top: 700 }, DESKTOP);
        const style = scenePositionStyle('right', stored);

        expect(Math.round((Number.parseFloat(String(style.right)) / 100) * DESKTOP.width)).toBeCloseTo(DESKTOP.width - 1800 - 500, -1);
        expect(Math.round((Number.parseFloat(String(style.bottom)) / 100) * DESKTOP.height)).toBeCloseTo(DESKTOP.height - 700 - 400, -1);
    });
});
