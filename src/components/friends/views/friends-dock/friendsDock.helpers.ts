import { LocalizeText, MessengerFriend } from '../../../../api';

export type FriendsDockTab = 'room' | 'online' | 'all' | 'requests';

const DOCK_TABS: FriendsDockTab[] = ['room', 'online', 'all', 'requests'];

/** The `friends-dock/show[/<tab>]` links received so far: `count` grows with each one, `tab` is the tab the last one asked for. */
export interface FriendsDockShow {
    count: number;
    tab: FriendsDockTab | null;
}

export const NO_DOCK_SHOW: FriendsDockShow = { count: 0, tab: null };

export const nextDockShow = (show: FriendsDockShow, tab?: string): FriendsDockShow => ({
    count: show.count + 1,
    tab: DOCK_TABS.find((known) => known === tab) ?? null
});

/* The Italian client ships without keys for the new dock, so every label
   falls back to the mockup wording instead of surfacing the raw key. */
export const dockText = (key: string, fallback: string, parameters: string[] = null, replacements: string[] = null) => {
    const text = LocalizeText(key, parameters, replacements);

    return text && text !== key ? text : fallback;
};

/* Staff Chat (id -1) and other pseudo entries are not real friendships. */
export const realFriends = (friends: MessengerFriend[]) => friends.filter((friend) => friend && friend.id > 0);

export const filterFriendsByName = (friends: MessengerFriend[], query: string) => {
    const needle = query.trim().toLocaleLowerCase();

    if (!needle) return friends;

    return friends.filter((friend) => (friend.name || '').toLocaleLowerCase().includes(needle));
};

export interface FriendsPresence {
    here: MessengerFriend[];
    away: MessengerFriend[];
    idle: MessengerFriend[];
}

/* `followingAllowed` is the wire flag Arcturus fills with "this friend is in a
   room", so an online friend is either here with us, away in some other room,
   or idle on the hotel view. */
export const splitFriendsByPresence = (onlineFriends: MessengerFriend[], isInCurrentRoom: (friendId: number) => boolean): FriendsPresence => {
    const presence: FriendsPresence = { here: [], away: [], idle: [] };

    for (const friend of realFriends(onlineFriends)) {
        if (isInCurrentRoom(friend.id)) presence.here.push(friend);
        else if (friend.followingAllowed) presence.away.push(friend);
        else presence.idle.push(friend);
    }

    return presence;
};

export const countPendingAlerts = (requestCount: number, unreadThreadCount: number) => Math.max(0, requestCount) + Math.max(0, unreadThreadCount);

export interface FriendRoomLike {
    roomId: number;
    roomName: string;
    ownerName: string;
    userCount: number;
    maxUserCount: number;
    friendIds: number[];
}

export interface FriendRoomGroup {
    roomId: number;
    roomName: string;
    ownerName: string;
    userCount: number;
    maxUserCount: number;
    friends: MessengerFriend[];
    isCurrent: boolean;
}

export interface FriendRoomsPresence {
    rooms: FriendRoomGroup[];
    idle: MessengerFriend[];
}

/* The custom FriendRooms packet (header 4910) tells us which room each friend
   is in; friends the server did not place anywhere are idle on the hotel view.
   The current room always comes first, then the busiest rooms. */
export const groupFriendsByRoom = (onlineFriends: MessengerFriend[], rooms: FriendRoomLike[], currentRoomId: number): FriendRoomsPresence => {
    const byId = new Map(realFriends(onlineFriends).map((friend) => [friend.id, friend]));
    const placed = new Set<number>();
    const groups: FriendRoomGroup[] = [];

    for (const room of rooms) {
        const friends = room.friendIds.map((id) => byId.get(id)).filter((friend) => !!friend);

        if (!friends.length) continue;

        for (const friend of friends) placed.add(friend.id);

        groups.push({
            roomId: room.roomId,
            roomName: room.roomName,
            ownerName: room.ownerName,
            userCount: room.userCount,
            maxUserCount: room.maxUserCount,
            friends,
            isCurrent: room.roomId === currentRoomId
        });
    }

    groups.sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.friends.length - a.friends.length || a.roomName.localeCompare(b.roomName));

    return { rooms: groups, idle: [...byId.values()].filter((friend) => !placed.has(friend.id)) };
};
