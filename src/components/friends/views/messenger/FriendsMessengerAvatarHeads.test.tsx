/* @vitest-environment jsdom */

import { AddLinkEventTracker, GetAvatarRenderManager, GetSessionDataManager } from '@olympus/renderer';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessengerFriend, MessengerThread, MessengerThreadChat } from '../../../../api';
import { useFriends, useHelp, useMessenger, useNotification, useTranslation } from '../../../../hooks';
import { closePearPhone, getPearPhoneApp, openPearPhoneApp } from '../../../../state/pearPhone';
import { FriendsMessengerView } from './FriendsMessengerView';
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

    it('uses a tightly cropped head in each conversation tab', () => {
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

        const avatar = document.querySelector<HTMLElement>('.nitro-messenger-phone__tab .avatar-image');

        expect(avatar).not.toBeNull();
        expect(avatar).toHaveClass('compact-head');
        expect(avatar).toHaveStyle({ backgroundSize: '44px 44px', backgroundPosition: 'center' });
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

    it('uses the six-avatar viewport with working overflow controls', async () => {
        const friends = Array.from({ length: 7 }, (_, index) => makeFriend(index + 1, `Friend ${index + 1}`));
        const threads = friends.map(makeThread);

        vi.mocked(useFriends).mockReturnValue({ getFriend: (id: number) => friends.find((entry) => entry.id === id) } as unknown as ReturnType<
            typeof useFriends
        >);
        vi.mocked(useMessenger).mockReturnValue({
            visibleThreads: threads,
            activeThread: threads[0],
            getMessageThread: (id: number) => threads.find((thread) => thread.participant.id === id),
            sendMessage: vi.fn(),
            setActiveThreadId: vi.fn(),
            closeThread: vi.fn(),
            typingUserIds: [],
            sendTypingStatus: vi.fn()
        } as unknown as ReturnType<typeof useMessenger>);

        render(<FriendsMessengerView />);

        const tracker = vi.mocked(AddLinkEventTracker).mock.calls[0][0];
        act(() => tracker.linkReceived('friends-messenger/open'));

        expect(document.querySelector('.nitro-messenger-phone .nitro-camera-phone__body--messenger')).not.toBeNull();
        expect(document.querySelectorAll('.nitro-messenger-phone__tab')).toHaveLength(6);
        expect(document.querySelector<HTMLButtonElement>('[data-action="scroll-left"]')).toBeDisabled();
        expect(document.querySelector<HTMLButtonElement>('[data-action="scroll-right"]')).not.toBeDisabled();

        fireEvent.click(document.querySelector<HTMLButtonElement>('[data-action="scroll-right"]'));

        await waitFor(() => expect(document.querySelector('[data-participant-id="7"]')).not.toBeNull());
        expect(document.querySelector('[data-participant-id="1"]')).toBeNull();
    });

    it('filters the strip by friend name or message text from the search pill', async () => {
        const friends = Array.from({ length: 7 }, (_, index) => makeFriend(index + 1, `Friend ${index + 1}`));
        const threads = friends.map(makeThread);

        threads[0].addMessage(7, 'ci vediamo in piscina');

        vi.mocked(useFriends).mockReturnValue({ getFriend: (id: number) => friends.find((entry) => entry.id === id) } as unknown as ReturnType<
            typeof useFriends
        >);
        vi.mocked(useMessenger).mockReturnValue({
            visibleThreads: threads,
            activeThread: threads[0],
            getMessageThread: (id: number) => threads.find((thread) => thread.participant.id === id),
            sendMessage: vi.fn(),
            setActiveThreadId: vi.fn(),
            typingUserIds: [],
            sendTypingStatus: vi.fn()
        } as unknown as ReturnType<typeof useMessenger>);

        render(<FriendsMessengerView />);
        act(() => vi.mocked(AddLinkEventTracker).mock.calls[0][0].linkReceived('friends-messenger/open'));

        const search = document.querySelector<HTMLInputElement>('.nitro-messenger-phone__search-input');

        expect(document.querySelector('[data-action="scroll-left"]')).not.toBeNull();
        expect(document.querySelectorAll('.nitro-messenger-phone__tab')).toHaveLength(6);

        fireEvent.change(search, { target: { value: 'friend 7' } });
        await waitFor(() => expect(document.querySelectorAll('.nitro-messenger-phone__tab')).toHaveLength(1));
        expect(document.querySelector('[data-participant-id="7"]')).not.toBeNull();
        expect(document.querySelector<HTMLButtonElement>('[data-action="scroll-right"]')).toBeDisabled();
        expect(document.querySelector('.nitro-messenger-phone__messages .messenger-status-notification')).toHaveTextContent('Nessun messaggio trovato');

        fireEvent.change(search, { target: { value: 'PISCINA' } });
        await waitFor(() => expect(document.querySelectorAll('.nitro-messenger-phone__tab')).toHaveLength(1));
        expect(document.querySelector('[data-participant-id="1"]')).not.toBeNull();
        expect(document.querySelectorAll('.nitro-messenger-phone__messages .messenger-message-row')).toHaveLength(1);

        fireEvent.click(document.querySelector('.nitro-messenger-phone__search-clear'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-messenger-phone__tab')).toHaveLength(6));
        expect(document.querySelectorAll('.nitro-messenger-phone__messages .messenger-message-row')).toHaveLength(2);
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

        expect(document.querySelector('.nitro-messenger-phone__tab .staff-chat-frank-icon.staff-chat-frank')).toHaveAttribute('data-size', '44');
        expect(document.querySelector('.nitro-messenger-phone__tab .avatar-image')).toBeNull();
        expect(document.querySelector('.nitro-messenger-phone__thread-head .staff-chat-frank-icon')).toHaveAttribute('data-size', '44');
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
