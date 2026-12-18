/* @vitest-environment jsdom */

import { AddLinkEventTracker } from '@olympus/renderer';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FriendsView } from './FriendsView';

let settings: object | null = null;

vi.mock('../../hooks', () => ({ useFriends: () => ({ settings }) }));
vi.mock('./views/friends-dock/FriendsDockView', () => ({
    FriendsDockView: ({ show }: { show: { count: number; tab: string | null } }) => <i data-shows={show.count} data-tab={show.tab ?? ''} id="dock" />
}));
vi.mock('./views/friends-list/FriendsListView', () => ({ FriendsListView: () => null }));
vi.mock('./views/messenger/FriendsMessengerView', () => ({ FriendsMessengerView: () => null }));

const dock = () => document.getElementById('dock');
const link = (url: string) => act(() => vi.mocked(AddLinkEventTracker).mock.calls[0][0].linkReceived(url));

describe('FriendsView', () => {
    beforeEach(() => {
        vi.mocked(AddLinkEventTracker).mockClear();
        document.body.innerHTML = '<div id="toolbar-friend-bar-container-desktop"></div>';
        settings = null;
    });

    afterEach(() => cleanup());

    it('counts the links that show the dock for it', () => {
        settings = {};
        render(<FriendsView />);

        expect(vi.mocked(AddLinkEventTracker).mock.calls[0][0].eventUrlPrefix).toBe('friends-dock/');
        expect(dock().dataset.shows).toBe('0');

        link('friends-dock/show');
        link('friends-dock/hide');

        expect(dock().dataset.shows).toBe('1');
        expect(dock().dataset.tab).toBe('');

        link('friends-dock/show/all');

        expect(dock().dataset.shows).toBe('2');
        expect(dock().dataset.tab).toBe('all');
    });

    it('keeps a link that comes before the messenger has answered', () => {
        const { rerender } = render(<FriendsView />);

        expect(dock()).toBeNull();

        link('friends-dock/show');
        settings = {};
        rerender(<FriendsView />);

        expect(dock().dataset.shows).toBe('1');
    });
});
