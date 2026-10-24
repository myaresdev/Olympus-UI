import { GetRenderer, GetStage } from '@olympus/renderer';

// Leaving a room for another one disposes the old room instance the moment the new session
// is added, so there is nothing left on the canvas to fade out. The last frame is grabbed
// right before CreateRoomSession runs and kept until the next room has initialised; RoomView
// shows it over the live canvas and dissolves it, mirroring the hotel view transition.
let snapshot: HTMLCanvasElement | null = null;
let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

const listeners = new Set<() => void>();

/* A room that never initialises (error, kick, disconnect) must not leave a frozen frame. */
const FALLBACK_CLEAR_MS = 8000;

const notify = () => listeners.forEach((listener) => listener());

const clearFallback = () => {
    if (fallbackTimer !== null) clearTimeout(fallbackTimer);

    fallbackTimer = null;
};

export const getRoomTransitionSnapshot = (): HTMLCanvasElement | null => snapshot;

export const subscribeRoomTransitionSnapshot = (listener: () => void): (() => void) => {
    listeners.add(listener);

    return () => { listeners.delete(listener); };
};

export const clearRoomTransitionSnapshot = (): void => {
    clearFallback();

    if (!snapshot) return;

    snapshot = null;
    notify();
};

export const captureRoomTransitionSnapshot = (): void => {
    let next: HTMLCanvasElement | null = null;

    try {
        const renderer = GetRenderer();
        // The screen frame, not the stage bounds: a room wider than the viewport would otherwise be squeezed into it.
        const extracted = renderer?.extract?.canvas({ target: GetStage(), frame: renderer.screen, resolution: renderer.resolution });

        if (extracted && extracted.width > 0 && extracted.height > 0) next = extracted as HTMLCanvasElement;
    } catch {
        next = null;
    }

    if (!next) return;

    clearFallback();
    snapshot = next;
    fallbackTimer = setTimeout(clearRoomTransitionSnapshot, FALLBACK_CLEAR_MS);
    notify();
};
