import { describe, expect, it } from 'vitest';
import { MessengerFriend } from './MessengerFriend';
import { MessengerThread } from './MessengerThread';
import { MessengerThreadChat } from './MessengerThreadChat';

const makeThread = (participantId: number): MessengerThread => {
    const friend = new MessengerFriend();
    friend.id = participantId;
    return new MessengerThread(friend);
};

describe('MessengerThread.setMessagesReadFromUser', () => {
    it("marks only the given user's messages as READ", () => {
        const thread = makeThread(7);
        const mine = thread.addMessage(100, 'a', 0, null, MessengerThreadChat.CHAT);
        const theirs = thread.addMessage(7, 'b', 0, null, MessengerThreadChat.CHAT);

        thread.setMessagesReadFromUser(100);

        expect(mine.status).toBe(MessengerThreadChat.READ);
        expect(theirs.status).toBe(MessengerThreadChat.SENT);
    });
});

describe('MessengerThread deletions', () => {
    it('removes the chat with the given server id and drops the group once empty', () => {
        const thread = makeThread(7);
        const mine = thread.addMessage(100, 'a', 0, null, MessengerThreadChat.CHAT);
        const theirs = thread.addMessage(7, 'b', 0, null, MessengerThreadChat.CHAT);
        mine.setServerId(900);
        theirs.setServerId(901);

        expect(thread.removeChatByServerId(900)).toBe(true);
        expect(thread.removeChatByServerId(900)).toBe(false);
        expect(thread.groups).toHaveLength(1);
        expect(thread.groups[0].chats.map((chat) => chat.serverId)).toEqual([901]);
    });

    it('ignores chats without a server id and clears everything on clearChats', () => {
        const thread = makeThread(7);
        thread.addMessage(7, 'b', 0, null, MessengerThreadChat.CHAT);

        expect(thread.removeChatByServerId(0)).toBe(false);
        expect(thread.unread).toBe(true);

        thread.clearChats();

        expect(thread.groups).toEqual([]);
        expect(thread.unread).toBe(false);
    });
});
