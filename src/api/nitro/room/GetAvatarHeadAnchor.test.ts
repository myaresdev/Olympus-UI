import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getPixels: vi.fn(),
    scale: 1,
    sprite: null as { offsetX: number; offsetY: number; texture: { source: object; width: number; height: number } } | null
}));

vi.mock('@olympus/renderer', () => ({
    GetRenderer: () => ({ texture: { getPixels: mocks.getPixels } }),
    GetRoomEngine: () => ({
        getRoomObject: () => ({ visualization: { getSprite: () => mocks.sprite } }),
        getRoomInstanceRenderingCanvasScale: () => mocks.scale
    }),
    RoomObjectCategory: { UNIT: 100 }
}));

import { GetAvatarHeadAnchor } from './GetAvatarHeadAnchor';

/* A 10x8 texture: air on rows 0-1, a 2px wide tuft at columns 6-7 on row 2, then
   a head 4px wide at columns 5-8 on rows 3-5, and a body 2px wide below. */
const texture = () => {
    const width = 10;
    const height = 8;
    const pixels = new Uint8ClampedArray(width * height * 4);
    const paint = (y: number, x0: number, x1: number) => {
        for (let x = x0; x <= x1; x++) pixels[(y * width + x) * 4 + 3] = 255;
    };

    paint(2, 6, 7);
    paint(3, 5, 8);
    paint(4, 5, 8);
    paint(5, 5, 8);
    paint(6, 6, 7);
    paint(7, 6, 7);

    return { pixels, width, height };
};

let clock = 1_000_000;

describe('GetAvatarHeadAnchor', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        // Past the re-read throttle of the previous test.
        clock += 10_000;
        vi.setSystemTime(clock);
        mocks.getPixels.mockReset();
        mocks.getPixels.mockImplementation(texture);
        mocks.scale = 1;
        mocks.sprite = { offsetX: -5, offsetY: -8, texture: { source: {}, width: 10, height: 8 } };
    });

    afterEach(() => vi.useRealTimers());

    it('anchors on the widest row of the head, not on the texture centre, and on the first drawn row', () => {
        expect(GetAvatarHeadAnchor(1, 3)).toEqual({ offsetX: -5 + 7, top: 8 - 2 });
    });

    it('reads a texture source once, and a new source at most every 120ms, reusing the last answer meanwhile', () => {
        GetAvatarHeadAnchor(1, 3);
        GetAvatarHeadAnchor(1, 3);

        expect(mocks.getPixels).toHaveBeenCalledTimes(1);

        mocks.sprite = { offsetX: -5, offsetY: -8, texture: { source: {}, width: 10, height: 8 } };
        vi.advanceTimersByTime(50);

        expect(GetAvatarHeadAnchor(1, 3)).toEqual({ offsetX: 2, top: 6 });
        expect(mocks.getPixels).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(100);
        GetAvatarHeadAnchor(1, 3);

        expect(mocks.getPixels).toHaveBeenCalledTimes(2);
    });

    it('scales with the room canvas', () => {
        mocks.scale = 2;

        expect(GetAvatarHeadAnchor(1, 3)).toEqual({ offsetX: 4, top: 12 });
    });

    it('gives up quietly without a sprite or when the read fails', () => {
        mocks.sprite = null;
        expect(GetAvatarHeadAnchor(1, 3)).toBeNull();

        mocks.sprite = { offsetX: 0, offsetY: 0, texture: { source: {}, width: 10, height: 8 } };
        vi.advanceTimersByTime(1000);
        mocks.getPixels.mockImplementation(() => {
            throw new Error('lost context');
        });
        expect(GetAvatarHeadAnchor(1, 3)).toBeNull();
    });
});
