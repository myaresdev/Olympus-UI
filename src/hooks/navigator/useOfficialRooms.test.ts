import { OfficialRoomEntryData } from '@olympus/renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../api', () => ({
    SendMessageComposer: vi.fn()
}));

import { OFFICIAL_ROOMS_TAB, pickGuestRooms } from './useOfficialRooms';

describe('pickGuestRooms', () => {
    it('keeps only guest rooms that carry room data', () => {
        const room = { type: OfficialRoomEntryData.TYPE_GUEST_ROOM, guestRoomData: { roomId: 7 } } as never;
        const orphan = { type: OfficialRoomEntryData.TYPE_GUEST_ROOM, guestRoomData: null } as never;
        const folder = { type: OfficialRoomEntryData.TYPE_FOLDER, guestRoomData: null } as never;

        expect(pickGuestRooms([folder, room, orphan])).toEqual([room]);
    });

    it('tolerates a missing list', () => {
        expect(pickGuestRooms(null)).toEqual([]);
    });

    it('answers the sidebar official entry', () => {
        expect(OFFICIAL_ROOMS_TAB).toBe('official_view');
    });
});
