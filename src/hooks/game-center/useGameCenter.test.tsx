/* @vitest-environment jsdom */

import { Game2GameNotFoundMessageEvent, GameListMessageEvent } from '@olympus/renderer';
import { consumeSnowWarReturnRoom } from '../../api/snowwar';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameCenterState } from './useGameCenter';

const mocks = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: any) => void>(),
    visitDesktop: vi.fn(),
    roomSession: null as { roomId: number } | null
}));

vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    GetRoomSession: () => mocks.roomSession,
    SendMessageComposer: vi.fn(),
    VisitDesktop: mocks.visitDesktop
}));

vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: any) => void) => mocks.handlers.set(type, handler)
}));

const fire = (type: unknown, parser: unknown = {}) => {
    const handler = mocks.handlers.get(type);

    expect(handler).toBeTypeOf('function');
    act(() => handler({ getParser: () => parser }));
};

describe('useGameCenterState', () => {
    beforeEach(() => {
        mocks.handlers.clear();
        mocks.visitDesktop.mockClear();
        mocks.roomSession = null;
        consumeSnowWarReturnRoom();
    });

    it('marks the game unavailable when the server hosts nothing under its id, until the list is read again', () => {
        const { result } = renderHook(() => useGameCenterState());
        const games = [{ gameId: 7, gameNameId: 'snowwar' }];

        fire(GameListMessageEvent, { games });
        expect(result.current.gameOffline).toBe(false);

        fire(Game2GameNotFoundMessageEvent);
        expect(result.current.gameOffline).toBe(true);

        fire(GameListMessageEvent, { games });
        expect(result.current.gameOffline).toBe(false);
    });

    it('opens the hub over the room instead of leaving it, and remembers the room', () => {
        mocks.roomSession = { roomId: 50 };

        const { result } = renderHook(() => useGameCenterState());

        act(() => result.current.setIsVisible(true));

        expect(result.current.isVisible).toBe(true);
        expect(mocks.visitDesktop).not.toHaveBeenCalled();
        expect(consumeSnowWarReturnRoom()).toBe(50);
    });
});
