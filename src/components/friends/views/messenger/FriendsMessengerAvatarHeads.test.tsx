/* @vitest-environment jsdom */

import { AddLinkEventTracker, GetAvatarRenderManager, GetSessionDataManager } from '@olympus/renderer';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessengerFriend, MessengerThread, MessengerThreadChat } from '../../../../api';
import { useFriends, useHelp, useMessenger, useNotification, useTranslation } from '../../../../hooks';
import { closePearPhone, getPearPhoneApp, openPearPhoneApp } from '../../../../state/pearPhone';
import { formatListTime, FriendsMessengerView, lastChatMessage, previewText } from './FriendsMessengerView';
import { canDeleteChat, DELETE_WINDOW_MS, FriendsMessengerThreadGroup } from './messenger-thread/FriendsMessengerThreadGroup';

vi.mock('../../../../hooks', () => ({
    useFriends: vi.fn(),
    useHelp: vi.fn(),
    useMessenger: vi.fn(),
    useNotification: vi.fn(),
    useTranslation: vi.fn()
}));

vi.mock('../../../../common/layout/avatarImageCrop', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../common/layout/avatarImageCrop')>()),
    cropTransparentImageUrl: vi.fn(async () => 'data:image/png;base64,cropped')
}));

vi.mock('../../StaffChatFrankIconView', () => ({
    StaffChatFrankIconView: (props: { className?: string; size: number }) => (
        <div className={`staff-chat-frank-icon ${props.className || ''}`.trim()} data-size={props.size} />
    )
}));

const figure = 'hd-180-1.ch-210-66.lg-270-82.sh-290-80';

const makeFriend = (id = 42, name = 'Lorenzo') => {
    const friend = new MessengerFriend();

    friend.id = id;
    friend.name = name;
    friend.gender = 0;
    friend.figure = figure;
    friend.online = true;

    return friend;
};

const makeThread = (friend: MessengerFriend) => {
    const thread = new MessengerThread(friend);

    thread.addMessage(friend.id, 'Ciao');

    return thread;
};

describe('Messenger avatar heads', () => {
    const friend = makeFriend();

    beforeEach(() => {
        vi.mocked(AddLinkEventTracker).mockClear();
        vi.mocked(GetAvatarRenderManager).mockReturnValue({
            createAvatarImage: () => ({
                setDirection: vi.fn(),
                processAsImageUrl: () => 'data:image/png;base64,raw',
                isPlaceholder: () => false,
                dispose: vi.fn()
            })
        } as unknown as ReturnType<typeof GetAvatarRenderManager>);
        vi.mocked(GetSessionDataManager).mockReturnValue({
            userId: 7,
            userName: 'Simoleo',
            figure
        } as ReturnType<typeof GetSessionDataManager>);
        vi.mocked(useFriends).mockReturnValue({ getFriend: () => friend } as unknown as ReturnType<typeof useFriends>);
        vi.mocked(useHelp).mockReturnValue({ report: vi.fn() } as unknown as ReturnType<typeof useHelp>);
        vi.mocked(useNotification).mockReturnValue({ showConfirm: vi.fn() } as unknown as ReturnType<typeof useNotification>);
        vi.mocked(useTranslation).mockReturnValue({
            settings: { enabled: false },
            translateOutgoing: vi.fn()
        } as unknown as ReturnType<typeof useTranslation>);
    });

    afterEach(() => {
        cleanup();
        closePearPhone();
    });

    it('uses a tightly cropped head in each chat row', () => {
        const thread = makeThread(friend);

        vi.mocked(useMessenger).mockReturnValue({
            visibleThreads: [thread],
            activeThread: null,
            getMessageThread: () => thread,
            sendMessage: vi.fn(),
            setActiveThreadId: vi.fn(),
            closeThread: vi.fn(),
            typingUserIds: [],
            sendTypingStatus: vi.fn()
        } as unknown as ReturnType<typeof useMessenger>);

        render(<FriendsMessengerView />);

        const tracker = vi.mocked(AddLinkEventTracker).mock.calls[0][0];

        act(() => tracker.linkReceived('friends-messenger/open'));

        const avatar = document.querySelector<HTMLElement>('.nitro-messenger-phone__row .avatar-image');

        expect(avatar).not.toBeNull();
        expect(avatar).toHaveClass('compact-head');
        expect(avatar).toHaveStyle({ backgroundSize: '48px 48px', backgroundPosition: 'center' });
        expect(document.querySelector('.nitro-messenger-phone__row-preview')).toHaveTextContent('Ciao');
        expect(document.querySelector('.nitro-messenger-phone__badge')).toHaveTextContent('1');
        expect(document.querySelector('.nitro-messenger-phone__presence')).not.toBeNull();
        expect(document.querySelector('.nitro-messenger-phone__compose')).toBeNull();
    });

    it('puts a round head after the body of incoming messages', () => {
        const thread = makeThread(friend);
        const { container } = render(<FriendsMessengerThreadGroup thread={thread} group={thread.groups[0]} />);
        const avatar = container.querySelector<HTMLElement>('.message-avatar .avatar-image');
        const row = container.querySelector<HTMLElement>('.messenger-message-row');

        expect(avatar).not.toBeNull();
        expect(avatar).toHaveClass('compact-head');
        expect(avatar).toHaveStyle({ backgroundSize: '40px 40px' });
        expect(row.lastElementChild).toHaveClass('message-avatar');
    });

    it('puts a round head before the body of sent messages', () => {
        const thread = new MessengerThread(friend);

        thread.addMessage(7, 'Ciao Lorenzo');

        const { container } = render(<FriendsMessengerThreadGroup thread={thread} group={thread.groups[0]} />);
        const avatar = container.querySelector<HTMLElement>('.messenger-message-row.own .message-avatar .avatar-image');
        const row = container.querySelector<HTMLElement>('.messenger-message-row.own');

        expect(avatar).not.toBeNull();
        expect(avatar.parentElement).toHaveClass('message-avatar--mirrored');
        expect(avatar).toHaveClass('compact-head');
        expect(row.firstElementChild).toHaveClass('message-avatar');
        expect(row.querySelector('.messenger-message-status')).toHaveAttribute('aria-label', 'sent');
        expect(container.querySelector('.messenger-message-row:not(.own) .messenger-message-status')).toBeNull();
    });

    it('turns my ticks from one to two to blue as the message is sent, delivered and read', () => {
        const thread = new MessengerThread(friend);
        const chat = thread.addMessage(7, 'Ciao Lorenzo');
        const ticks = () => {
            cleanup();

            const { container } = render(<FriendsMessengerThreadGroup thread={thread} group={thread.groups[0]} />);
            const status = container.querySelector('.messenger-message-status');

            return { label: status.getAttribute('aria-label'), checks: status.querySelectorAll('.messenger-status-check').length, read: status.querySelectorAll('.messenger-status-check.read').length };
        };

        expect(ticks()).toEqual({ label: 'sent', checks: 1, read: 0 });

        chat.setStatus(MessengerThreadChat.DELIVERED);
        expect(ticks()).toEqual({ label: 'delivered', checks: 2, read: 0 });

        thread.setMessagesReadFromUser(7);
        expect(ticks()).toEqual({ label: 'read', checks: 2, read: 1 });
    });

    it('lists every conversation newest first and opens one on tap', () => {
        const friends = Array.from({ length: 7 }, (_, index) => makeFriend(index + 1, `Friend ${index + 1}`));
        const threads = friends.map(makeThread);
        const setActiveThreadId = vi.fn();

        vi.spyOn(threads[2].addMessage(3, 'ultimo arrivato').date, 'getTime').mockReturnValue(Date.now() + 60000);
        vi.spyOn(lastChatMessage(threads[5]).date, 'getTime').mockReturnValue(Date.now() - 86400000 * 3);

        vi.mocked(useFriends).mockReturnValue({ getFriend: (id: number) => friends.find((entry) => entry.id === id) } as unknown as ReturnType<
            typeof useFriends
        >);
        vi.mocked(useMessenger).mockReturnValue({
            visibleThreads: threads,
            activeThread: null,
            getMessageThread: (id: number) => threads.find((thread) => thread.participant.id === id),
            sendMessage: vi.fn(),
            setActiveThreadId,
            typingUserIds: [],
            sendTypingStatus: vi.fn()
        } as unknown as ReturnType<typeof useMessenger>);

        render(<FriendsMessengerView />);
        act(() => vi.mocked(AddLinkEventTracker).mock.calls[0][0].linkReceived('friends-messenger/open'));

        const rows = document.querySelectorAll<HTMLElement>('.nitro-messenger-phone__row');

        expect(document.querySelector('.nitro-messenger-phone .nitro-camera-phone__body--messenger')).not.toBeNull();
        expect(rows).toHaveLength(7);
        expect(rows[0].dataset.participantId).toBe('3');
        expect(rows[0].querySelector('.nitro-messenger-phone__row-preview')).toHaveTextContent('ultimo arrivato');
        expect(rows[0].querySelector('.nitro-messenger-phone__badge')).toHaveTextContent('2');
        expect(rows[6].dataset.participantId).toBe('6');
        expect(document.querySelector('.nitro-camera-phone__subheading')).toBeNull();

        fireEvent.click(rows[0]);
        expect(setActiveThreadId).toHaveBeenCalledWith(threads[2].threadId);
    });

    it('starts a new chat from the friends list and comes back with the arrow', () => {
        const friends = [makeFriend(1, 'Anna'), makeFriend(2, 'Bruno')];
        const offline = makeFriend(3, 'Carla');
        const thread = makeThread(friends[1]);
        const setActiveThreadId = vi.fn();

        offline.online = false;
        vi.mocked(useFriends).mockReturnValue({
            getFriend: (id: number) => [...friends, offline].find((entry) => entry.id === id),
            onlineFriends: friends,
            offlineFriends: [offline]
        } as unknown as ReturnType<typeof useFriends>);
        vi.mocked(useMessenger).mockReturnValue({
            visibleThreads: [],
            activeThread: null,
            getMessageThread: (id: number) => (id === 2 ? thread : null),
            sendMessage: vi.fn(),
            setActiveThreadId,
            typingUserIds: [],
            sendTypingStatus: vi.fn()
        } as unknown as ReturnType<typeof useMessenger>);

        render(<FriendsMessengerView />);
        act(() => vi.mocked(AddLinkEventTracker).mock.calls[0][0].linkReceived('friends-messenger/open'));

        expect(document.querySelector('.nitro-messenger-phone__empty')).toHaveTextContent('Nessuna chat');

        fireEvent.click(document.querySelector('[data-action="new-chat"]'));

        const rows = document.querySelectorAll<HTMLElement>('.nitro-messenger-phone__row');

        expect(rows).toHaveLength(3);
        expect(rows[0].dataset.friendId).toBe('1');
        expect(rows[2].querySelector('.nitro-messenger-phone__row-preview')).toHaveTextContent('Offline');
        expect(rows[2].querySelector('.nitro-messenger-phone__presence')).toBeNull();

        fireEvent.change(document.querySelector<HTMLInputElement>('.nitro-messenger-phone__search-input'), { target: { value: 'bru' } });
        expect(document.querySelectorAll('.nitro-messenger-phone__row')).toHaveLength(1);

        fireEvent.click(document.querySelector('[data-action="back"]'));
        expect(document.querySelector('[data-action="new-chat"]')).not.toBeNull();
        expect(document.querySelector<HTMLInputElement>('.nitro-messenger-phone__search-input').value).toBe('');

        fireEvent.click(document.querySelector('[data-action="new-chat"]'));
        fireEvent.click(document.querySelector('[data-friend-id="2"]'));
        expect(setActiveThreadId).toHaveBeenCalledWith(thread.threadId);
    });

    it('shows a compact chat header with the back arrow and the presence line', () => {
        const thread = makeThread(friend);
        const setActiveThreadId = vi.fn();

        vi.mocked(useMessenger).mockReturnValue({
            visibleThreads: [thread],
            activeThread: thread,
            getMessageThread: () => thread,
            sendMessage: vi.fn(),
            setActiveThreadId,
            typingUserIds: [friend.id],
            sendTypingStatus: vi.fn()
        } as unknown as ReturnType<typeof useMessenger>);

        render(<FriendsMessengerView />);
        act(() => vi.mocked(AddLinkEventTracker).mock.calls[0][0].linkReceived('friends-messenger/open'));

        expect(document.querySelector('.nitro-messenger-phone__row')).toBeNull();
        expect(document.querySelector('.nitro-messenger-phone__thread-name')).toHaveTextContent('Lorenzo');
        expect(document.querySelector('.nitro-messenger-phone__thread-status')).toHaveClass('nitro-messenger-phone__thread-status--typing');
        expect(document.querySelectorAll('.nitro-messenger-phone__action')).toHaveLength(4);
        expect(document.querySelector('.nitro-messenger-phone__compose')).not.toBeNull();

        fireEvent.click(document.querySelector('.nitro-messenger-phone__thread [data-action="back"]'));
        expect(setActiveThreadId).toHaveBeenCalledWith(-1);
    });

    it('previews the last message like WhatsApp: mine prefixed, habbicons named, time by day', () => {
        const thread = new MessengerThread(friend);

        thread.addMessage(friend.id, 'ciao', 0, null, MessengerThreadChat.STATUS_NOTIFICATION);
        expect(previewText(thread, 7)).toBe('');

        thread.addMessage(friend.id, 'come va?');
        expect(previewText(thread, 7)).toBe('come va?');

        thread.addMessage(7, '\uE00012');
        expect(previewText(thread, 7)).toBe('Tu: Habbicon');

        const noon = new Date(2026, 10, 10, 12, 5).getTime();

        expect(formatListTime(new Date(2026, 10, 10, 9, 7).getTime(), noon)).toBe('09:07');
        expect(formatListTime(new Date(2026, 10, 9, 23, 59).getTime(), noon)).toBe('Ieri');
        expect(formatListTime(new Date(2026, 10, 2, 8, 0).getTime(), noon)).toBe('02/11');
    });

    it('filters the list by friend name or message text and the open chat by message text', async () => {
        const friends = Array.from({ length: 7 }, (_, index) => makeFriend(index + 1, `Friend ${index + 1}`));
        const threads = friends.map(makeThread);
        const messenger = {
            visibleThreads: threads,
            activeThread: null as MessengerThread,
            getMessageThread: (id: number) => threads.find((thread) => thread.participant.id === id),
            sendMessage: vi.fn(),
            setActiveThreadId: vi.fn(),
            typingUserIds: [],
            sendTypingStatus: vi.fn()
        };

        threads[0].addMessage(7, 'ci vediamo in piscina');

        vi.mocked(useFriends).mockReturnValue({ getFriend: (id: number) => friends.find((entry) => entry.id === id) } as unknown as ReturnType<
            typeof useFriends
        >);
        vi.mocked(useMessenger).mockReturnValue(messenger as unknown as ReturnType<typeof useMessenger>);

        const { rerender } = render(<FriendsMessengerView />);
        act(() => vi.mocked(AddLinkEventTracker).mock.calls[0][0].linkReceived('friends-messenger/open'));

        const search = () => document.querySelector<HTMLInputElement>('.nitro-messenger-phone__search-input');

        expect(document.querySelectorAll('.nitro-messenger-phone__row')).toHaveLength(7);

        fireEvent.change(search(), { target: { value: 'friend 7' } });
        await waitFor(() => expect(document.querySelectorAll('.nitro-messenger-phone__row')).toHaveLength(1));
        expect(document.querySelector('[data-participant-id="7"]')).not.toBeNull();

        fireEvent.change(search(), { target: { value: 'PISCINA' } });
        await waitFor(() => expect(document.querySelectorAll('.nitro-messenger-phone__row')).toHaveLength(1));
        expect(document.querySelector('[data-participant-id="1"]')).not.toBeNull();

        fireEvent.change(search(), { target: { value: 'niente' } });
        await waitFor(() => expect(document.querySelector('.nitro-messenger-phone__empty')).toHaveTextContent('Nessun messaggio trovato'));

        fireEvent.click(document.querySelector('.nitro-messenger-phone__search-clear'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-messenger-phone__row')).toHaveLength(7));

        messenger.activeThread = threads[0];
        vi.mocked(useMessenger).mockReturnValue(messenger as unknown as ReturnType<typeof useMessenger>);
        rerender(<FriendsMessengerView />);

        expect(document.querySelectorAll('.nitro-messenger-phone__messages .messenger-message-row')).toHaveLength(2);
        fireEvent.change(search(), { target: { value: 'PISCINA' } });
        await waitFor(() => expect(document.querySelectorAll('.nitro-messenger-phone__messages .messenger-message-row')).toHaveLength(1));

        fireEvent.change(search(), { target: { value: 'friend 7' } });
        await waitFor(() => expect(document.querySelector('.nitro-messenger-phone__messages .messenger-status-notification')).toHaveTextContent('Nessun messaggio trovato'));
    });

    it('renders the dedicated Frank face and no user actions for Staff Chat', () => {
        const staff = makeFriend(-1, 'Staff Chat');
        staff.figure = 'ADM';
        const thread = makeThread(staff);

        vi.mocked(useFriends).mockReturnValue({ getFriend: () => staff } as unknown as ReturnType<typeof useFriends>);
        vi.mocked(useMessenger).mockReturnValue({
            visibleThreads: [thread],
            activeThread: thread,
            getMessageThread: () => thread,
            sendMessage: vi.fn(),
            setActiveThreadId: vi.fn(),
            closeThread: vi.fn(),
            typingUserIds: [],
            sendTypingStatus: vi.fn()
        } as unknown as ReturnType<typeof useMessenger>);

        render(<FriendsMessengerView />);

        const tracker = vi.mocked(AddLinkEventTracker).mock.calls[0][0];
        act(() => tracker.linkReceived('friends-messenger/open'));

        expect(document.querySelector('.nitro-messenger-phone__thread-head .staff-chat-frank-icon.staff-chat-frank')).toHaveAttribute('data-size', '40');
        expect(document.querySelector('.nitro-messenger-phone__thread-head .avatar-image')).toBeNull();
        expect(document.querySelector('.nitro-messenger-phone__thread-status')).toBeNull();
        expect(document.querySelector('.nitro-messenger-phone__actions')).toBeNull();
        expect(document.querySelector('.nitro-messenger-phone__action--danger')).toBeNull();
        expect(document.querySelectorAll('.nitro-messenger-phone__close')).toHaveLength(1);
        expect(document.querySelector('.nitro-messenger-phone__close')).toHaveClass('nitro-camera-phone__round');
    });

    it('takes the one pear phone over from the camera and hands it back through the home bar', () => {
        const thread = makeThread(friend);

        vi.mocked(useMessenger).mockReturnValue({
            visibleThreads: [thread],
            activeThread: thread,
            getMessageThread: () => thread,
            sendMessage: vi.fn(),
            setActiveThreadId: vi.fn(),
            typingUserIds: [],
            sendTypingStatus: vi.fn()
        } as unknown as ReturnType<typeof useMessenger>);

        act(() => openPearPhoneApp('camera'));
        render(<FriendsMessengerView />);
        expect(document.querySelector('.nitro-messenger-phone')).toBeNull();

        act(() => vi.mocked(AddLinkEventTracker).mock.calls[0][0].linkReceived(`friends-messenger/${friend.id}`));
        expect(getPearPhoneApp()).toBe('messenger');
        expect(document.querySelector('.nitro-messenger-phone')).not.toBeNull();

        act(() => openPearPhoneApp('camera'));
        expect(document.querySelector('.nitro-messenger-phone')).toBeNull();

        act(() => vi.mocked(AddLinkEventTracker).mock.calls[0][0].linkReceived('friends-messenger/toggle'));
        fireEvent.click(document.querySelector('button.nitro-camera-phone__home'));
        expect(getPearPhoneApp()).toBe('home');
        expect(document.querySelector('.nitro-messenger-phone')).toBeNull();

        act(() => vi.mocked(AddLinkEventTracker).mock.calls[0][0].linkReceived('friends-messenger/open'));
        fireEvent.click(document.querySelector('.nitro-messenger-phone__close'));
        expect(getPearPhoneApp()).toBe('none');
    });
});

describe('Messenger message deletion window', () => {
    const friend = makeFriend();

    beforeEach(() => {
        vi.mocked(GetSessionDataManager).mockReturnValue({ userId: 7, userName: 'Simoleo', figure } as ReturnType<typeof GetSessionDataManager>);
        vi.mocked(useFriends).mockReturnValue({ getFriend: () => friend } as unknown as ReturnType<typeof useFriends>);
    });

    afterEach(() => cleanup());

    it('offers the bin only on own stored messages younger than two minutes', () => {
        const thread = new MessengerThread(friend);
        const fresh = thread.addMessage(7, 'appena inviato');
        const stale = thread.addMessage(7, 'vecchio');
        const pending = thread.addMessage(7, 'in volo');
        fresh.setServerId(900);
        stale.setServerId(901);
        vi.spyOn(stale.date, 'getTime').mockReturnValue(Date.now() - DELETE_WINDOW_MS - 1000);
        const onDeleteMessage = vi.fn();

        const { container } = render(<FriendsMessengerThreadGroup thread={thread} group={thread.groups[0]} onDeleteMessage={onDeleteMessage} />);
        const buttons = container.querySelectorAll<HTMLButtonElement>('.messenger-message-delete');

        expect(buttons).toHaveLength(1);
        expect(canDeleteChat(pending, Date.now())).toBe(false);
        fireEvent.click(buttons[0]);
        expect(onDeleteMessage).toHaveBeenCalledWith(fresh);
    });

    it('never offers the bin on incoming messages', () => {
        const thread = new MessengerThread(friend);
        thread.addMessage(friend.id, 'ciao').setServerId(902);

        const { container } = render(<FriendsMessengerThreadGroup thread={thread} group={thread.groups[0]} onDeleteMessage={vi.fn()} />);

        expect(container.querySelector('.messenger-message-delete')).toBeNull();
    });
});
