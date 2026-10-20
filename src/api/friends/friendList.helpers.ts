import { FriendParser } from '@olympus/renderer';
import { MessengerFriend } from './MessengerFriend';

const toMessengerFriend = (parser: FriendParser): MessengerFriend => {
    const friend = new MessengerFriend();

    friend.populate(parser);

    return friend;
};

/** A friend list fragment replaces the friends it carries and appends the ones it does not know yet. */
export const applyFriendListFragment = (friends: MessengerFriend[], fragment: FriendParser[]): MessengerFriend[] => {
    const next = [...friends];

    for (const parser of fragment) {
        const friend = toMessengerFriend(parser);
        const index = next.findIndex((existing) => existing.id === friend.id);

        if (index === -1) next.push(friend);
        else next[index] = friend;
    }

    return next;
};

/** Added and updated friends go to the front when new, in place when known; removed ids drop out. */
export const applyFriendListUpdate = (
    friends: MessengerFriend[],
    addedFriends: FriendParser[],
    updatedFriends: FriendParser[],
    removedFriendIds: number[]
): MessengerFriend[] => {
    const next = [...friends];

    for (const parser of [...addedFriends, ...updatedFriends]) {
        const friend = toMessengerFriend(parser);
        const index = next.findIndex((existing) => existing.id === friend.id);

        if (index === -1) next.unshift(friend);
        else next[index] = friend;
    }

    for (const removedId of removedFriendIds) {
        const index = next.findIndex((existing) => existing.id === removedId);

        if (index > -1) next.splice(index, 1);
    }

    return next;
};

/**
 * The friends an update flips from offline to online, judged against the list as it was right
 * before that update. Arcturus sends one update when a friend connects and another a moment later
 * when they enter their home room: only the first one is a login.
 */
export const findFriendsComingOnline = (previousFriends: MessengerFriend[], updatedFriends: FriendParser[]): MessengerFriend[] => {
    const previousById = new Map(previousFriends.map((friend) => [friend.id, friend]));

    return updatedFriends
        .filter((parser) => {
            const previous = previousById.get(parser.id);

            return !!previous && !previous.online && parser.online;
        })
        .map(toMessengerFriend);
};
