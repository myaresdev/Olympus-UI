import { describe, expect, it, vi } from 'vitest';

// The module reads the renderer at call time only; nothing here needs a WebGL context.
vi.mock('@olympus/renderer', () => ({
    GetRenderer: () => null,
    GetRoomEngine: () => null,
    NitroRectangle: class {},
    TextureUtils: {}
}));

import { anchorBufferOnFrame } from './blitRoomCanvasToViewfinder';

describe('anchorBufferOnFrame', () => {
    it('keeps the top-left corner when the frame is drawn at the buffer size', () => {
        expect(anchorBufferOnFrame({ left: 500, top: 300, width: 320, height: 320 }, 320, 320)).toEqual({ left: 500, top: 300 });
    });

    it('grows the shot evenly around a frame zoomed down to fit a laptop', () => {
        // 320px frame at zoom 0.8 is 256px on screen: the extra 64px split 32 a side.
        expect(anchorBufferOnFrame({ left: 500, top: 300, width: 256, height: 256 }, 320, 320)).toEqual({ left: 468, top: 268 });
    });

    it('centres a smaller buffer inside a larger frame the same way', () => {
        expect(anchorBufferOnFrame({ left: 0, top: 0, width: 130, height: 130 }, 110, 110)).toEqual({ left: 10, top: 10 });
    });
});
