import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Moving between rooms disposes the old room instance as soon as the new session
 * is added, so the dissolve cannot animate the live canvas. CreateRoomSession keeps
 * the last frame and RoomView fades it out over the new room, like the hotel view.
 */
const readSource = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('RoomView room-to-room transition', () => {
    it('captures the last frame before the new session replaces the current room', () => {
        const createRoomSession = readSource('src/api/nitro/session/CreateRoomSession.ts');

        expect(createRoomSession).toContain('captureRoomTransitionSnapshot();');
        expect(createRoomSession.indexOf('captureRoomTransitionSnapshot();')).toBeLessThan(createRoomSession.indexOf('.createSession(roomId, password)'));
        // No frame to keep when there is no room on screen, and no capture when re-entering the same room.
        // RoomSessionManager.getSession() returns the current session for any id, so it cannot be the guard.
        expect(createRoomSession).not.toContain('getSession(roomId)');
        expect(createRoomSession).toContain('if (current && current.roomId !== roomId) captureRoomTransitionSnapshot();');
    });

    it('dissolves the kept frame over the new room once it has painted', () => {
        const roomView = readSource('src/components/room/RoomView.tsx');

        expect(roomView).toContain('useSyncExternalStore(subscribeRoomTransitionSnapshot, getRoomTransitionSnapshot)');
        expect(roomView).toContain('window.requestAnimationFrame(() => clearRoomTransitionSnapshot())');
        expect(roomView).toContain('element.replaceChildren(transitionSnapshot);');
        expect(roomView).toMatch(/<motion\.div key="room-transition" ref=\{mountTransitionSnapshot\} className="nitro-room-transition" initial=\{\{ opacity: 1 \}\} animate=\{\{ opacity: 1 \}\} exit=\{\{ opacity: 0 \}\} transition=\{\{ duration: 0\.2, ease: 'easeInOut' \}\}/);
        // The overlay sits before the widgets so they stack above it without z-index juggling.
        expect(roomView.indexOf('key="room-transition"')).toBeLessThan(roomView.indexOf('<RoomWidgetsView />'));
    });

    it('stretches the kept frame over the live canvas without catching pointer events', () => {
        const indexCss = readSource('src/css/index.css');

        expect(indexCss).toMatch(/\.nitro-room-transition \{[^}]*position: absolute;[^}]*inset: 0;[^}]*pointer-events: none;[^}]*will-change: opacity;/);
        expect(indexCss).toMatch(/\.nitro-room-transition > canvas \{[^}]*width: 100%;[^}]*height: 100%;/);
    });
});
