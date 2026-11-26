/* @vitest-environment jsdom */

import {
    Game2FriendsLeaderboardEvent,
    Game2GameCancelledMessageEvent,
    Game2TotalLeaderboardEvent,
    SnowWarInitArenaEvent,
    SnowWarStartLobbyCounterEvent,
    WeeklyCompetitiveLeaderboardEvent
} from '@olympus/renderer';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { consumeSnowWarReturnRoom, setSnowWarReturnRoom } from '../../api/snowwar';
import { useSnowWarState } from './useSnowWar';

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
    useMessageEvent: (type: unknown, handler: (event: any) => void) => mocks.handlers.set(type, handler),
    useNitroEvent: () => {}
}));

const fire = (type: unknown, parser: unknown = {}) => {
    const handler = mocks.handlers.get(type);

    expect(handler).toBeTypeOf('function');
    act(() => handler({ getParser: () => parser }));
};

const entry = (userId: number, name: string) => ({ userId, score: 10, rank: 1, name, figure: 'hd-180-1', gender: 'M' });

describe('useSnowWarState', () => {
    beforeEach(() => {
        mocks.handlers.clear();
        mocks.visitDesktop.mockClear();
        mocks.roomSession = null;
        consumeSnowWarReturnRoom();
    });

    it('opens the all-time tables and keeps the week of the last weekly table', () => {
        const { result } = renderHook(() => useSnowWarState());

        fire(WeeklyCompetitiveLeaderboardEvent, {
            gameTypeId: 0,
            year: 2026,
            week: 48,
            maxOffset: 3,
            currentOffset: 1,
            minutesUntilReset: 90,
            totalListSize: 2,
            leaderboard: [entry(1, 'weekly')]
        });
        fire(Game2TotalLeaderboardEvent, { gameTypeId: 0, totalListSize: 1, leaderboard: [entry(2, 'all-time')] });

        expect(result.current.leaderboard).toMatchObject({
            isOpen: true,
            weekly: false,
            friendsOnly: false,
            groups: false,
            year: 2026,
            week: 48,
            maxOffset: 0,
            currentOffset: 0,
            totalListSize: 1
        });
        expect(result.current.leaderboard.entries.map((row) => row.name)).toEqual(['all-time']);

        fire(Game2FriendsLeaderboardEvent, { gameTypeId: 0, totalListSize: 1, leaderboard: [entry(3, 'friend')] });

        expect(result.current.leaderboard.friendsOnly).toBe(true);
        expect(result.current.leaderboard.entries.map((row) => row.name)).toEqual(['friend']);
    });

    it('ignores the all-time table of another game type', () => {
        const { result } = renderHook(() => useSnowWarState());

        fire(Game2TotalLeaderboardEvent, { gameTypeId: 3, totalListSize: 1, leaderboard: [entry(2, 'other game')] });

        expect(result.current.leaderboard.isOpen).toBe(false);
    });

    it('goes back to the queue when the lobby countdown is cancelled', () => {
        const { result, unmount } = renderHook(() => useSnowWarState());

        fire(SnowWarStartLobbyCounterEvent, { secondsUntilStart: 10 });
        expect(result.current.phase).toBe('lobby');
        expect(result.current.lobbySeconds).toBeGreaterThan(0);

        fire(Game2GameCancelledMessageEvent);
        expect(result.current.phase).toBe('queued');
        expect(result.current.lobbySeconds).toBe(0);

        unmount();
    });

    it('leaves a player outside the lobby untouched when a countdown is cancelled', () => {
        const { result } = renderHook(() => useSnowWarState());

        fire(Game2GameCancelledMessageEvent);

        expect(result.current.phase).toBe('idle');
    });

    it('stays in the room through the queue and the lobby, and leaves it when the arena loads', () => {
        mocks.roomSession = { roomId: 50 };

        const { result, unmount } = renderHook(() => useSnowWarState());

        fire(SnowWarStartLobbyCounterEvent, { secondsUntilStart: 10 });
        expect(mocks.visitDesktop).not.toHaveBeenCalled();

        fire(SnowWarInitArenaEvent);

        expect(result.current.phase).toBe('loading');
        expect(mocks.visitDesktop).toHaveBeenCalledTimes(1);
        expect(consumeSnowWarReturnRoom()).toBe(50);

        unmount();
    });

    it('keeps the room to return to when a rematch starts from outside any room', () => {
        setSnowWarReturnRoom(50);

        const { unmount } = renderHook(() => useSnowWarState());

        fire(SnowWarInitArenaEvent);

        expect(consumeSnowWarReturnRoom()).toBe(50);

        unmount();
    });

    it('leaves the room for the arena editor', () => {
        mocks.roomSession = { roomId: 50 };

        const { result, unmount } = renderHook(() => useSnowWarState());

        act(() => result.current.startEditing());

        expect(mocks.visitDesktop).toHaveBeenCalledTimes(1);
        expect(consumeSnowWarReturnRoom()).toBe(50);

        unmount();
    });
});
