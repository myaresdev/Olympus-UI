/* @vitest-environment jsdom */

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MessengerFriend } from '../../../../api';
import { FriendsRemoveConfirmationView } from './FriendsListRemoveConfirmationView';

vi.mock('../../../../common', () => ({
    Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) => <button type="button" disabled={disabled} onClick={onClick}>{children}</button>,
    LayoutAvatarImageView: () => <span className="avatar-image" />,
    NitroCardView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    NitroCardHeaderView: ({ headerText }: { headerText: string }) => <h3>{headerText}</h3>,
    NitroCardContentView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>
}));

const friend = { id: 7, name: 'prova', figure: '', motto: 'Account di prova', online: false } as MessengerFriend;

describe('FriendsRemoveConfirmationView', () => {
    afterEach(() => cleanup());

    it('shows the friend card and removes on the danger action', () => {
        const removeSelectedFriends = vi.fn();
        const { container, getByText } = render(
            <FriendsRemoveConfirmationView selectedFriendsIds={[7]} friends={[friend]} removeFriendsText="friendlist.removefriendconfirm.userlist" removeSelectedFriends={removeSelectedFriends} onCloseClick={vi.fn()} />
        );

        expect(container.querySelectorAll('.nitro-friends-remove-confirmation-friend')).toHaveLength(1);
        expect(container).toHaveTextContent('prova');
        expect(container).toHaveTextContent('Account di prova');
        expect(container.querySelector('.nitro-friends-remove-confirmation-text')).toBeNull();

        fireEvent.click(getByText('Rimuovi'));

        expect(removeSelectedFriends).toHaveBeenCalledTimes(1);
    });

    it('falls back to the name list when callers only know the ids', () => {
        const { container } = render(
            <FriendsRemoveConfirmationView selectedFriendsIds={[1, 2]} removeFriendsText={'Vuoi rimuovere questi Amici:\nAlice\nBruno'} removeSelectedFriends={vi.fn()} onCloseClick={vi.fn()} />
        );

        expect(container.querySelector('.nitro-friends-remove-confirmation-names')).toHaveTextContent('Alice');
        expect(container.querySelector('.nitro-friends-remove-confirmation-friends')).toBeNull();
    });
});
