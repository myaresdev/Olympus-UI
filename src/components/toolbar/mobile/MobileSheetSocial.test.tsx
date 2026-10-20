import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MobileSheetSocial } from './MobileSheetSocial';

const mocks = vi.hoisted(() => ({
    getUserProfile: vi.fn(),
    openMessengerChat: vi.fn(),
    sendMessageComposer: vi.fn(),
    followFriend: vi.fn(),
    roomId: 51
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

vi.mock('@olympus/renderer', () => ({
    GetSessionDataManager: () => ({ userId: 42 }),
    HabboSearchComposer: class {},
    HabboSearchResultEvent: class {},
    SendRoomInviteComposer: class {
        constructor(public message: string, public ids: number[]) {}
    }
}));

vi.mock('../../../api', () => ({
    GetRoomSession: () => ({ roomId: mocks.roomId }),
    GetUserProfile: mocks.getUserProfile,
    LocalizeText: (key: string) => key,
    OpenMessengerChat: mocks.openMessengerChat,
    SendMessageComposer: mocks.sendMessageComposer
}));

vi.mock('../../../common', () => ({
    LayoutAvatarImageView: () => <span className="avatar-image" />
}));

const friend = (id: number, name: string, online: boolean, followingAllowed = true) => ({ id, name, online, followingAllowed, figure: 'hr-100', gender: 'M', motto: '' });

vi.mock('../../../hooks', () => ({
    useFriendsActions: () => ({ requestFriendRooms: vi.fn(), followFriend: mocks.followFriend, requestResponse: vi.fn(), requestFriend: vi.fn() }),
    useFriendsState: () => ({
        onlineFriends: [friend(1, 'Ares', true), friend(2, 'Nardo', true, false)],
        offlineFriends: [friend(3, 'Pippo', false)],
        requests: [],
        friendRooms: [],
        sentRequests: [],
        canRequestFriend: () => true,
        getFriend: () => null
    }),
    useMessageEvent: vi.fn()
}));

const row = (name: string) => Array.from(document.querySelectorAll('.mobile-sheet__friend')).find((element) => element.querySelector('.mobile-sheet__friend-name')?.textContent === name) as HTMLElement;
const action = (name: string, label: string) => row(name).querySelector<HTMLButtonElement>(`.mobile-sheet__friend-act[aria-label="${label}"]`);

describe('friends in the mobile sheet', () => {
    it('opens the profile from the head and the chat from the first action, closing the sheet', () => {
        const onAction = vi.fn();

        render(<MobileSheetSocial onAction={onAction} />);
        fireEvent.click(row('Ares').querySelector('button.mobile-sheet__friend-head'));
        fireEvent.click(action('Ares', 'Messaggio'));

        expect(mocks.getUserProfile).toHaveBeenCalledWith(1);
        expect(mocks.openMessengerChat).toHaveBeenCalledWith(1);
        expect(onAction).toHaveBeenCalledTimes(2);
    });

    it('offers follow and invite only to online friends, follow greyed where it is not allowed', () => {
        render(<MobileSheetSocial onAction={vi.fn()} />);

        expect(action('Ares', 'Segui').disabled).toBe(false);
        expect(action('Nardo', 'Segui').disabled).toBe(true);
        expect(action('Ares', 'Invita')).not.toBeNull();
        expect(action('Pippo', 'Segui')).toBeNull();
        expect(action('Pippo', 'Invita')).toBeNull();
        expect(action('Pippo', 'Messaggio')).not.toBeNull();

        fireEvent.click(action('Ares', 'Segui'));
        expect(mocks.followFriend).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
    });

    it('unfolds the invite message under the row and sends it to that friend alone', () => {
        const onAction = vi.fn();

        render(<MobileSheetSocial onAction={onAction} />);
        fireEvent.click(action('Ares', 'Invita'));

        const form = row('Ares').querySelector('form.mobile-sheet__friend-invite');
        const send = form.querySelector<HTMLButtonElement>('button[type="submit"]');

        expect(send.disabled).toBe(true);
        fireEvent.change(form.querySelector('input'), { target: { value: 'vieni qui' } });
        expect(send.disabled).toBe(false);
        fireEvent.submit(form);

        expect(mocks.sendMessageComposer).toHaveBeenCalledWith(expect.objectContaining({ message: 'vieni qui', ids: [1] }));
        expect(onAction).toHaveBeenCalledTimes(1);
    });
});
