import { GetRoomEngine, RoomObjectCategory, RoomObjectType, RoomUnitEvent, RoomUnitRemoveEvent, RoomUnitStatusEvent } from '@olympus/renderer';
import { useEffect, useState } from 'react';
import { GetRoomSession } from '../../../api';
import { useMessageEvent } from '../../events';
import { useActiveRoomSessionSnapshot } from '../../session/useSessionSnapshots';

export type FloorplanAvatar = { id: number; row: number; col: number };

type UnitStatus = { id: number; x: number; y: number; didMove: boolean; targetX: number; targetY: number };
type UnitEntry = { roomIndex: number; x: number; y: number; userType: number };

const NO_AVATARS: FloorplanAvatar[] = [];

const place = (avatars: FloorplanAvatar[], id: number, row: number, col: number, add: boolean): FloorplanAvatar[] => {
    const index = avatars.findIndex((avatar) => avatar.id === id);

    if (index < 0) return add ? [...avatars, { id, row, col }] : avatars;
    if (avatars[index].row === row && avatars[index].col === col) return avatars;

    const next = [...avatars];
    next[index] = { id, row, col };

    return next;
};

// Arcturus puts a walking unit on the next tile as the step starts, while the
// status still reports the tile it is leaving: the step's target is where it stands.
export const applyUnitStatuses = (avatars: FloorplanAvatar[], statuses: readonly UnitStatus[]): FloorplanAvatar[] =>
    statuses.reduce((acc, status) => place(acc, status.id, status.didMove ? status.targetY : status.y, status.didMove ? status.targetX : status.x, false), avatars);

export const addUnits = (avatars: FloorplanAvatar[], units: readonly UnitEntry[]): FloorplanAvatar[] =>
    units.reduce((acc, unit) => (unit.userType === RoomObjectType.USER ? place(acc, unit.roomIndex, unit.y, unit.x, true) : acc), avatars);

export const removeUnit = (avatars: FloorplanAvatar[], id: number): FloorplanAvatar[] => (avatars.some((avatar) => avatar.id === id) ? avatars.filter((avatar) => avatar.id !== id) : avatars);

const readRoomAvatars = (roomId: number): FloorplanAvatar[] => {
    const users = GetRoomSession()?.userDataManager;
    const avatars: FloorplanAvatar[] = [];

    for (const roomObject of GetRoomEngine().getRoomObjects(roomId, RoomObjectCategory.UNIT)) {
        if (users?.getUserDataByIndex(roomObject.id)?.type !== RoomObjectType.USER) continue;

        const location = roomObject.getLocation();

        avatars.push({ id: roomObject.id, row: Math.round(location.y), col: Math.round(location.x) });
    }

    return avatars;
};

export const useFloorplanAvatars = ({ enabled }: { enabled: boolean }): FloorplanAvatar[] => {
    const roomId = useActiveRoomSessionSnapshot()?.roomId ?? -1;
    const [avatars, setAvatars] = useState<FloorplanAvatar[]>(NO_AVATARS);

    useEffect(() => {
        setAvatars(enabled && roomId >= 0 ? readRoomAvatars(roomId) : NO_AVATARS);
    }, [enabled, roomId]);

    useMessageEvent<RoomUnitStatusEvent>(RoomUnitStatusEvent, (event) => {
        if (enabled) setAvatars((current) => applyUnitStatuses(current, event.getParser().statuses));
    });

    useMessageEvent<RoomUnitEvent>(RoomUnitEvent, (event) => {
        if (enabled) setAvatars((current) => addUnits(current, event.getParser().users));
    });

    useMessageEvent<RoomUnitRemoveEvent>(RoomUnitRemoveEvent, (event) => {
        if (enabled) setAvatars((current) => removeUnit(current, event.getParser().unitId));
    });

    return avatars;
};
