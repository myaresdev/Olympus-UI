import { FriendParser } from '@olympus/renderer';
import { describe, expect, it } from 'vitest';
import { applyFriendListFragment, applyFriendListUpdate, findFriendsComingOnline } from './friendList.helpers';
import { MessengerFriend } from './MessengerFriend';

const parser = (id: number, online: boolean, name = `friend-${id}`): FriendParser =>
    ({
        id,
        name,
        gender: 0,
        online,
        followingAllowed: true,
        figure: 'hr-100',
        categoryId: 0,
        motto: '',
        realName: '',
        lastAccess: '',
        persistedMessageUser: false,
        vipMember: false,
        pocketHabboUser: false,
        relationshipStatus: 0
    }) as unknown as FriendParser;

const friend = (id: number, online: boolean): MessengerFriend => {
    const value = new MessengerFriend();

    value.populate(parser(id, online));

    return value;
};

describe('friend list helpers', () => {
    it('merges a fragment, replacing known friends and appending new ones', () => {
        const next = applyFriendListFragment([friend(1, false), friend(2, true)], [parser(2, false), parser(3, true)]);

        expect(next.map((value) => [value.id, value.online])).toEqual([
            [1, false],
            [2, false],
            [3, true]
        ]);
    });

    it('applies an update: new friends first, known ones in place, removed ones gone', () => {
        const next = applyFriendListUpdate([friend(1, false), friend(2, true)], [parser(9, true)], [parser(1, true)], [2]);

        expect(next.map((value) => [value.id, value.online])).toEqual([
            [9, true],
            [1, true]
        ]);
    });

    it('reports only the friends flipping from offline to online', () => {
        const previous = [friend(1, false), friend(2, true), friend(3, false)];
        const online = findFriendsComingOnline(previous, [parser(1, true), parser(2, true), parser(3, false), parser(4, true)]);

        expect(online.map((value) => value.id)).toEqual([1]);
        expect(online[0]).toBeInstanceOf(MessengerFriend);
    });

    it('does not report the follow-up room update once the login was already applied', () => {
        const afterLogin = applyFriendListUpdate([friend(1, false)], [], [parser(1, true)], []);

        expect(findFriendsComingOnline(afterLogin, [parser(1, true)])).toEqual([]);
    });
});
