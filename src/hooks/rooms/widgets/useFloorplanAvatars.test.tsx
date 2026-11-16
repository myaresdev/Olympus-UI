/* @vitest-environment jsdom */

import { RoomObjectType, RoomUnitEvent, RoomUnitRemoveEvent, RoomUnitStatusEvent } from '@olympus/renderer';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addUnits, applyUnitStatuses, FloorplanAvatar, removeUnit, useFloorplanAvatars } from './useFloorplanAvatars';

type RoomUnit = { id: number; x: number; y: number; type: unknown };

let roomUnits: RoomUnit[] = [];
const getRoomObjects = vi.fn((_roomId: number, _category: number) => roomUnits.map((unit) => ({ id: unit.id, getLocation: () => ({ x: unit.x, y: unit.y }) })));

vi.mock('@olympus/renderer', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@olympus/renderer')>();

    return {
        ...actual,
        GetRoomEngine: () => ({ getRoomObjects: (roomId: number, category: number) => getRoomObjects(roomId, category) })
    };
});

vi.mock('../../../api', () => ({
    GetRoomSession: () => ({
        userDataManager: {
            getUserDataByIndex: (roomIndex: number) => roomUnits.find((unit) => unit.id === roomIndex) ?? null
        }
    })
}));

const handlers = new Map<unknown, (event: unknown) => void>();

vi.mock('../../events', () => ({
    useMessageEvent: (eventClass: unknown, handler: (event: unknown) => void) => {
        handlers.set(eventClass, handler);
    }
}));

vi.mock('../../session/useSessionSnapshots', () => ({
    useActiveRoomSessionSnapshot: () => ({ roomId: 42 })
}));

const fire = (eventClass: unknown, parser: unknown) => act(() => handlers.get(eventClass)!({ getParser: () => parser }));
const status = (id: number, x: number, y: number, target?: [number, number]) => ({ id, x, y, didMove: !!target, targetX: target?.[0] ?? 0, targetY: target?.[1] ?? 0 });

describe('useFloorplanAvatars', () => {
    beforeEach(() => {
        handlers.clear();
        getRoomObjects.mockClear();
        roomUnits = [
            { id: 0, x: 3, y: 5, type: RoomObjectType.USER },
            { id: 1, x: 1, y: 1, type: RoomObjectType.PET },
            { id: 2, x: 6.4, y: 2.6, type: RoomObjectType.USER }
        ];
    });

    afterEach(() => cleanup());

    it('starts from the real users already in the room, on the tile they stand on', () => {
        const { result } = renderHook(() => useFloorplanAvatars({ enabled: true }));

        expect(getRoomObjects).toHaveBeenCalledWith(42, 20);
        expect(result.current).toEqual([
            { id: 0, row: 5, col: 3 },
            { id: 2, row: 3, col: 6 }
        ]);
    });

    it('follows a walking user to the tile of the step in progress and ignores units it does not track', () => {
        const { result } = renderHook(() => useFloorplanAvatars({ enabled: true }));

        fire(RoomUnitStatusEvent, { statuses: [status(0, 3, 5, [4, 5]), status(1, 1, 1, [2, 1])] });
        expect(result.current).toEqual([
            { id: 0, row: 5, col: 4 },
            { id: 2, row: 3, col: 6 }
        ]);

        fire(RoomUnitStatusEvent, { statuses: [status(0, 4, 5)] });
        expect(result.current[0]).toEqual({ id: 0, row: 5, col: 4 });
    });

    it('adds users entering the room, not bots, and drops the ones leaving', () => {
        const { result } = renderHook(() => useFloorplanAvatars({ enabled: true }));

        fire(RoomUnitEvent, {
            users: [
                { roomIndex: 7, x: 0, y: 10, userType: RoomObjectType.USER },
                { roomIndex: 8, x: 2, y: 2, userType: RoomObjectType.BOT }
            ]
        });
        expect(result.current.map((avatar) => avatar.id)).toEqual([0, 2, 7]);
        expect(result.current[2]).toEqual({ id: 7, row: 10, col: 0 });

        fire(RoomUnitRemoveEvent, { unitId: 0 });
        expect(result.current.map((avatar) => avatar.id)).toEqual([2, 7]);
    });

    it('holds nothing while disabled and reads the room again when enabled', () => {
        const { result, rerender } = renderHook(({ enabled }) => useFloorplanAvatars({ enabled }), { initialProps: { enabled: false } });

        expect(result.current).toEqual([]);
        expect(getRoomObjects).not.toHaveBeenCalled();

        fire(RoomUnitEvent, { users: [{ roomIndex: 7, x: 0, y: 10, userType: RoomObjectType.USER }] });
        expect(result.current).toEqual([]);

        rerender({ enabled: true });
        expect(result.current.map((avatar) => avatar.id)).toEqual([0, 2]);

        rerender({ enabled: false });
        expect(result.current).toEqual([]);
    });
});

describe('floorplan avatar updates', () => {
    const avatars: FloorplanAvatar[] = [{ id: 0, row: 5, col: 3 }];

    it('keeps the same list when nothing moved, so the views do not redraw', () => {
        expect(applyUnitStatuses(avatars, [status(0, 3, 5)])).toBe(avatars);
        expect(addUnits(avatars, [{ roomIndex: 0, x: 3, y: 5, userType: RoomObjectType.USER }])).toBe(avatars);
        expect(removeUnit(avatars, 9)).toBe(avatars);
    });
});
