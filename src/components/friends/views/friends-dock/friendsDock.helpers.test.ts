import { describe, expect, it, vi } from 'vitest';
import { MessengerFriend } from '../../../../api';
import { countPendingAlerts, filterFriendsByName, groupFriendsByRoom, NO_DOCK_SHOW, nextDockShow, realFriends, splitFriendsByPresence } from './friendsDock.helpers';

vi.mock('../../../../api', () => ({ LocalizeText: (key: string) => key }));

const friend = (id: number, name: string, extra: Partial<MessengerFriend> = {}) => ({ id, name, online: true, followingAllowed: false, ...extra }) as MessengerFriend;

describe('friends dock helpers', () => {
    it('drops Staff Chat and other pseudo friends from the counters', () => {
        expect(realFriends([friend(-1, 'Staff Chat'), friend(1, 'Alice'), null])).toEqual([friend(1, 'Alice')]);
    });

    it('filters by name without caring about case or surrounding spaces', () => {
        const list = [friend(1, 'Alice'), friend(2, 'bruno'), friend(3, 'Carla')];

        expect(filterFriendsByName(list, '  AL ')).toEqual([friend(1, 'Alice')]);
        expect(filterFriendsByName(list, '')).toBe(list);
    });

    it('splits online friends into here, away and idle from the in-room flag', () => {
        const here = friend(1, 'Alice', { followingAllowed: true });
        const away = friend(2, 'Bruno', { followingAllowed: true });
        const idle = friend(3, 'Carla', { followingAllowed: false });

        const presence = splitFriendsByPresence([friend(-1, 'Staff Chat'), here, away, idle], (id) => id === 1);

        expect(presence.here).toEqual([here]);
        expect(presence.away).toEqual([away]);
        expect(presence.idle).toEqual([idle]);
    });

    it('adds requests and unread threads into the red counter', () => {
        expect(countPendingAlerts(2, 1)).toBe(3);
        expect(countPendingAlerts(0, 0)).toBe(0);
        expect(countPendingAlerts(-1, 2)).toBe(2);
    });

    it('groups online friends by the room the server placed them in, current room first', () => {
        const alice = friend(1, 'Alice');
        const bob = friend(2, 'Bob');
        const carl = friend(3, 'Carl');
        const dora = friend(4, 'Dora');
        const room = (roomId: number, roomName: string, friendIds: number[]) => ({ roomId, roomName, ownerName: 'owner', userCount: friendIds.length, maxUserCount: 25, friendIds });

        const presence = groupFriendsByRoom([alice, bob, carl, dora, friend(-1, 'Staff Chat')], [room(7, 'Piscina', [1, 2]), room(9, 'Hall', [3]), room(11, 'Vuota', [99])], 9);

        expect(presence.rooms.map((group) => group.roomId)).toEqual([9, 7]);
        expect(presence.rooms[0].isCurrent).toBe(true);
        expect(presence.rooms[0].friends).toEqual([carl]);
        expect(presence.rooms[1].friends).toEqual([alice, bob]);
        expect(presence.idle).toEqual([dora]);
    });

    it('treats every online friend as idle when the server reports no rooms', () => {
        const alice = friend(1, 'Alice');

        expect(groupFriendsByRoom([alice], [], -1)).toEqual({ rooms: [], idle: [alice] });
    });

    it('counts every show link and keeps the tab it names, when the dock has it', () => {
        const first = nextDockShow(NO_DOCK_SHOW, 'all');

        expect(first).toEqual({ count: 1, tab: 'all' });
        expect(nextDockShow(first, 'requests')).toEqual({ count: 2, tab: 'requests' });
        expect(nextDockShow(first)).toEqual({ count: 2, tab: null });
        expect(nextDockShow(first, 'constructor')).toEqual({ count: 2, tab: null });
    });
});
