import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const extractCanvas = vi.fn();

vi.mock('@olympus/renderer', () => ({
    GetRenderer: () => ({ extract: { canvas: extractCanvas }, screen: 'screen', resolution: 2 }),
    GetStage: () => 'stage'
}));

const frame = (width: number, height: number) => ({ width, height }) as unknown as HTMLCanvasElement;

describe('room transition snapshot', () => {
    beforeEach(async () => {
        vi.useFakeTimers();
        extractCanvas.mockReset();
        const { clearRoomTransitionSnapshot } = await import('./RoomTransitionSnapshot');
        clearRoomTransitionSnapshot();
    });

    afterEach(() => vi.useRealTimers());

    it('grabs the stage as rendered and tells subscribers', async () => {
        const { captureRoomTransitionSnapshot, getRoomTransitionSnapshot, subscribeRoomTransitionSnapshot } = await import('./RoomTransitionSnapshot');
        const listener = vi.fn();
        const canvas = frame(1280, 720);

        extractCanvas.mockReturnValue(canvas);
        subscribeRoomTransitionSnapshot(listener);
        captureRoomTransitionSnapshot();

        expect(extractCanvas).toHaveBeenCalledWith({ target: 'stage', frame: 'screen', resolution: 2 });
        expect(getRoomTransitionSnapshot()).toBe(canvas);
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('keeps nothing when the renderer has no frame to give', async () => {
        const { captureRoomTransitionSnapshot, getRoomTransitionSnapshot, subscribeRoomTransitionSnapshot } = await import('./RoomTransitionSnapshot');
        const listener = vi.fn();

        subscribeRoomTransitionSnapshot(listener);
        extractCanvas.mockReturnValue(frame(0, 0));
        captureRoomTransitionSnapshot();
        extractCanvas.mockImplementation(() => { throw new Error('context lost'); });
        captureRoomTransitionSnapshot();

        expect(getRoomTransitionSnapshot()).toBeNull();
        expect(listener).not.toHaveBeenCalled();
    });

    it('is released by the next room, or by the fallback timer when no room ever comes', async () => {
        const { captureRoomTransitionSnapshot, clearRoomTransitionSnapshot, getRoomTransitionSnapshot, subscribeRoomTransitionSnapshot } = await import('./RoomTransitionSnapshot');
        const listener = vi.fn();

        subscribeRoomTransitionSnapshot(listener);
        extractCanvas.mockReturnValue(frame(10, 10));
        captureRoomTransitionSnapshot();
        clearRoomTransitionSnapshot();
        expect(getRoomTransitionSnapshot()).toBeNull();
        expect(listener).toHaveBeenCalledTimes(2);

        clearRoomTransitionSnapshot();
        expect(listener).toHaveBeenCalledTimes(2);

        captureRoomTransitionSnapshot();
        vi.advanceTimersByTime(7999);
        expect(getRoomTransitionSnapshot()).not.toBeNull();
        vi.advanceTimersByTime(1);
        expect(getRoomTransitionSnapshot()).toBeNull();
    });
});
