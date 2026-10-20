import { GetRoomEngine } from '@olympus/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyRoomZoom, getRoomZoomLevel, getRoomZoomScale, stepRoomZoom } from './roomZoom.helpers';

const { config } = vi.hoisted(() => ({ config: new Map<string, unknown>() }));

vi.mock('../../../../api', () => ({
    GetConfigurationValue: (key: string, fallback: unknown) => (config.has(key) ? config.get(key) : fallback)
}));

describe('AIR room zoom levels', () => {
    it.each([
        [0, 0.5],
        [1, 1],
        [2, 2],
        [3, 4]
    ])('maps level %i to renderer scale %f', (level, scale) => {
        expect(getRoomZoomScale(level)).toBe(scale);
        expect(getRoomZoomLevel(scale)).toBe(level);
    });

    it('clamps zoom steps between 0.5x and 4x', () => {
        expect(stepRoomZoom(0.5, -1)).toBe(0.5);
        expect(stepRoomZoom(0.5, 1)).toBe(1);
        expect(stepRoomZoom(1, 1)).toBe(2);
        expect(stepRoomZoom(2, 1)).toBe(4);
        expect(stepRoomZoom(4, 1)).toBe(4);
        expect(stepRoomZoom(4, -1)).toBe(2);
    });
});

describe('applyRoomZoom below 1x', () => {
    const geometry = { performZoomIn: vi.fn(), performZoomOut: vi.fn() };
    const setScale = vi.fn();

    beforeEach(() => {
        config.clear();
        geometry.performZoomIn.mockClear();
        geometry.performZoomOut.mockClear();
        setScale.mockClear();
        vi.mocked(GetRoomEngine).mockReturnValue({
            getRoomInstanceGeometry: () => geometry,
            setRoomInstanceRenderingCanvasScale: setScale
        } as never);
    });

    it('keeps the size-64 geometry and halves the display by default', () => {
        applyRoomZoom(7, 0.5);

        expect(geometry.performZoomIn).toHaveBeenCalledTimes(1);
        expect(geometry.performZoomOut).not.toHaveBeenCalled();
        expect(setScale).toHaveBeenCalledWith(7, 1, 0.5);
    });

    it('switches to the size-32 geometry at display 1 when native sprites are configured', () => {
        config.set('room.zoom.out.native_sprites', true);

        applyRoomZoom(7, 0.5);

        expect(geometry.performZoomOut).toHaveBeenCalledTimes(1);
        expect(setScale).toHaveBeenCalledWith(7, 1, 1);
    });

    it('never touches the zoomed-out geometry at 1x and above', () => {
        config.set('room.zoom.out.native_sprites', true);

        applyRoomZoom(7, 2);

        expect(geometry.performZoomIn).toHaveBeenCalledTimes(1);
        expect(setScale).toHaveBeenCalledWith(7, 1, 2);
    });
});
