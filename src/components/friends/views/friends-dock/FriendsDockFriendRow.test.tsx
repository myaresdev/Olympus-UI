/* @vitest-environment jsdom */

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MessengerFriend } from '../../../../api';
import { FriendsDockFriendRow } from './FriendsDockFriendRow';

vi.mock('../../../../hooks', () => ({ useFriendsActions: () => ({ followFriend: vi.fn() }) }));
vi.mock('../../../../common', () => ({ LayoutAvatarImageView: () => null }));
vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../api')>()),
    GetUserProfile: vi.fn(),
    OpenMessengerChat: vi.fn()
}));

const makeFriend = (id: number, online: boolean): MessengerFriend => ({ id, name: `friend-${id}`, figure: '', online, followingAllowed: true }) as MessengerFriend;

describe('FriendsDockFriendRow', () => {
    afterEach(() => cleanup());

    it.each([true, false])('offers remove friendship when online is %s', (online) => {
        const onRemove = vi.fn();
        const friend = makeFriend(7, online);
        const { container } = render(<ul><FriendsDockFriendRow friend={friend} onInvite={vi.fn()} onRemove={onRemove} /></ul>);

        fireEvent.click(container.querySelector('.friends-dock__action--danger'));

        expect(onRemove).toHaveBeenCalledWith(friend);
    });

    it('hides remove friendship for pseudo entries such as Staff Chat', () => {
        const { container } = render(<ul><FriendsDockFriendRow friend={makeFriend(-1, true)} onInvite={vi.fn()} onRemove={vi.fn()} /></ul>);

        expect(container.querySelector('.friends-dock__action--danger')).toBeNull();
    });
});
