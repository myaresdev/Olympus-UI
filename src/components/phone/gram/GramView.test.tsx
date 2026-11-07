/* @vitest-environment jsdom */

import { CreateLinkEvent, GetSessionDataManager, GramNewPostEvent } from '@olympus/renderer';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchGramComments, fetchGramFeed, fetchGramProfile, GramNewPost, GramPost, publishGramText } from '../../../api';
import { useMessageEvent } from '../../../hooks';
import { closePearPhone, getPearPhoneApp, openPearPhoneApp } from '../../../state/pearPhone';
import { GramView } from './GramView';

const { getFriend } = vi.hoisted(() => ({ getFriend: vi.fn() }));

vi.mock('../../../hooks', () => ({ useMessageEvent: vi.fn(), useFriends: () => ({ getFriend }) }));
vi.mock('../../../common', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../common')>()),
    LayoutAvatarImageView: () => null,
    DraggableWindow: ({ children }: { children: unknown }) => <>{children}</>
}));
vi.mock('../../../common/card/useWindowFitZoom', () => ({ useWindowFitZoom: () => 1 }));
vi.mock('../../../api/gram/GramApi', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../api/gram/GramApi')>()),
    fetchGramComments: vi.fn(),
    fetchGramFeed: vi.fn(),
    fetchGramPhotos: vi.fn(),
    fetchGramProfile: vi.fn(),
    followGramUser: vi.fn(),
    searchGramUsers: vi.fn(),
    publishGramText: vi.fn(),
    sendGramLike: vi.fn()
}));

const post = (postId: number, overrides: Partial<GramPost> = {}): GramPost => ({
    postId,
    userId: 1,
    username: 'Ares',
    figure: 'hr-100',
    roomId: 7,
    roomName: 'Lobby',
    timestamp: Math.floor(Date.now() / 1000) - 120,
    url: `https://img/${postId}.png`,
    message: '',
    likeCount: 3,
    commentCount: 2,
    likedByMe: false,
    ...overrides
});

describe('GramView', () => {
    beforeEach(() => {
        vi.mocked(GetSessionDataManager).mockReturnValue({ userId: 1, userName: 'Ares', figure: 'hr-100' } as never);
        vi.mocked(fetchGramFeed).mockResolvedValue({ page: 0, userId: -1, hasMore: false, posts: [ post(2), post(1, { userId: 5, username: 'Beta', url: '', message: 'solo testo', commentCount: 0 }) ] });
    });

    afterEach(() => {
        cleanup();
        closePearPhone();
        vi.clearAllMocks();
    });

    it('shows the feed as Instagram cards: picture or text, heart and bubble row, likes line, comments link, stories', async () => {
        const dayAgo = Math.floor(Date.now() / 1000) - 24 * 60 * 60;
        vi.mocked(fetchGramFeed).mockResolvedValue({ page: 0, userId: -1, hasMore: false, posts: [
            post(2),
            post(1, { userId: 5, username: 'Beta', url: '', message: 'solo testo', commentCount: 0 }),
            post(4, { userId: 6, username: 'Gamma', timestamp: dayAgo + 600 }),
            post(3, { userId: 7, username: 'Delta', timestamp: dayAgo - 600 })
        ] });

        render(<GramView />);
        act(() => openPearPhoneApp('gram'));

        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(4));

        const [photo, text] = Array.from(document.querySelectorAll('.nitro-gram__post'));
        expect(photo.querySelector('.nitro-gram__photo img')).toHaveAttribute('src', 'https://img/2.png');
        expect(photo.querySelector('.nitro-gram__likes')).toHaveTextContent('3 mi piace');
        expect(photo.querySelectorAll('.nitro-gram__actions .nitro-gram__action')).toHaveLength(2);
        expect(photo.querySelector('.nitro-gram__link')).toHaveTextContent('Vedi tutti i 2 commenti');
        expect(text.classList.contains('nitro-gram__post--text')).toBe(true);
        expect(text.querySelector('.nitro-gram__text')).toHaveTextContent('solo testo');
        expect(text.querySelector('.nitro-gram__link')).toHaveTextContent('Aggiungi un commento...');
        const stories = Array.from(document.querySelectorAll('.nitro-gram__story'));
        expect(stories).toHaveLength(2);
        expect(stories[0]).toHaveClass('nitro-gram__story--me');
        expect(stories[0].querySelector('.nitro-gram__story-add')).not.toBeNull();
        expect(stories[0].querySelector('.nitro-gram__story-name')).toHaveTextContent('La tua storia');
        expect(stories[1].querySelector('.nitro-gram__story-name')).toHaveTextContent('Gamma');
        expect(document.querySelector('.nitro-gram__header .nitro-gram__logo')).toHaveTextContent('gram');
        expect(screen.getAllByTitle('Nuovo post')).toHaveLength(1);
        expect(document.querySelectorAll('.nitro-gram__bottom .nitro-camera-phone__round')).toHaveLength(1);

        fireEvent.click(screen.getByTitle('Messaggi'));
        expect(getPearPhoneApp()).toBe('messenger');
    });

    it('opens the thread as a strip over the comments and keeps the feed mounted behind it', async () => {
        vi.mocked(fetchGramComments).mockResolvedValue({ postId: 2, comments: [ { id: 9, userId: 5, username: 'Beta', figure: 'hr-100', message: 'bella!', timestamp: Math.floor(Date.now() / 1000) - 60, canDelete: false } ] });

        render(<GramView />);
        act(() => openPearPhoneApp('gram'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__feed .nitro-gram__post')).toHaveLength(2));

        fireEvent.click(document.querySelector('.nitro-gram__feed .nitro-gram__link'));

        await waitFor(() => expect(document.querySelector('.nitro-gram__comment-text')).toHaveTextContent('bella!'));
        expect(fetchGramComments).toHaveBeenCalledWith(2);
        expect(document.querySelector('.nitro-gram__detail .nitro-gram__post--detail .nitro-gram__photo img')).toHaveAttribute('src', 'https://img/2.png');
        expect(document.querySelector('.nitro-gram__detail .nitro-gram__link')).toBeNull();
        expect(document.querySelector<HTMLElement>('.nitro-gram__feed').hidden).toBe(true);
        expect(document.querySelectorAll('.nitro-gram__feed .nitro-gram__post')).toHaveLength(2);

        fireEvent.click(screen.getByTitle('Indietro'));
        expect(document.querySelector<HTMLElement>('.nitro-gram__feed').hidden).toBe(false);
        expect(document.querySelector('.nitro-gram__detail')).toBeNull();
    });

    const tabButton = (label: string) => document.querySelector<HTMLButtonElement>(`.nitro-gram__tab[title="${label}"]`) as HTMLButtonElement;

    it('moves between the home feed, the lens and my profile from the tab bar', async () => {
        vi.mocked(fetchGramProfile).mockResolvedValue({ userId: 1, username: 'Ares', figure: 'hr-100', motto: 'ciao hotel', postCount: 1, followerCount: 12, followingCount: 7, followedByMe: false });

        render(<GramView />);
        act(() => openPearPhoneApp('gram'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2));
        expect(fetchGramFeed).toHaveBeenLastCalledWith(0, -1);
        expect(tabButton('Home')).toHaveClass('nitro-gram__tab--active');
        expect(screen.queryByTitle('Aggiorna')).toBeNull();

        vi.mocked(fetchGramFeed).mockResolvedValue({ page: 0, userId: -2, hasMore: false, posts: [ post(2), post(1, { userId: 5, username: 'Beta' }) ] });
        fireEvent.click(screen.getByTitle('Cerca'));

        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__explore .nitro-gram__thumb')).toHaveLength(2));
        expect(fetchGramFeed).toHaveBeenLastCalledWith(0, -2);
        expect(screen.getByTitle('Cerca')).toHaveClass('nitro-gram__tab--active');
        expect(screen.getByPlaceholderText('Cerca utenti')).not.toBeNull();

        vi.mocked(fetchGramFeed).mockResolvedValue({ page: 0, userId: 1, hasMore: false, posts: [ post(2) ] });
        fireEvent.click(screen.getByTitle('Il mio profilo'));

        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__profile .nitro-gram__thumb')).toHaveLength(1));
        expect(fetchGramFeed).toHaveBeenLastCalledWith(0, 1);
        expect(fetchGramProfile).toHaveBeenCalledWith(1);
        await waitFor(() => expect(document.querySelector('.nitro-gram__profile-motto')).toHaveTextContent('ciao hotel'));
        expect(document.querySelector('.nitro-gram__heading')).toHaveClass('nitro-gram__logo');
        expect(document.querySelector('.nitro-gram__heading')).not.toHaveTextContent('Ares');
        expect(document.querySelector('.nitro-gram__profile-stats')).toHaveTextContent('1 post12 follower7 seguiti');
        expect(document.querySelector('.nitro-gram__follow')).toBeNull();
        expect(screen.getByTitle('Il mio profilo')).toHaveClass('nitro-gram__tab--active');
        expect(document.querySelector<HTMLElement>('.nitro-gram__feed').hidden).toBe(true);

        fireEvent.click(tabButton('Home'));
        expect(document.querySelector<HTMLElement>('.nitro-gram__feed').hidden).toBe(false);
        expect(document.querySelector('.nitro-gram__profile')).toBeNull();
        expect(fetchGramFeed).toHaveBeenCalledTimes(3);
    });

    it('opens a grid post as a single card and reaches the comments from its bubble', async () => {
        vi.mocked(fetchGramProfile).mockResolvedValue({ userId: 1, username: 'Ares', figure: 'hr-100', motto: '', postCount: 1, followerCount: 0, followingCount: 0, followedByMe: false });
        vi.mocked(fetchGramComments).mockResolvedValue({ postId: 2, comments: [] });

        render(<GramView />);
        act(() => openPearPhoneApp('gram'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2));

        vi.mocked(fetchGramFeed).mockResolvedValue({ page: 0, userId: 1, hasMore: false, posts: [ post(2) ] });
        fireEvent.click(screen.getByTitle('Il mio profilo'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__thumb')).toHaveLength(1));

        fireEvent.click(document.querySelector('.nitro-gram__thumb'));
        expect(document.querySelector('.nitro-gram__single .nitro-gram__post .nitro-gram__photo img')).toHaveAttribute('src', 'https://img/2.png');
        expect(document.querySelector('.nitro-gram__detail')).toBeNull();
        expect(document.querySelector('.nitro-gram__heading')).toHaveTextContent('Post');

        fireEvent.click(document.querySelector('.nitro-gram__single [title="Commenti"]'));
        await waitFor(() => expect(document.querySelector('.nitro-gram__detail')).not.toBeNull());
        expect(fetchGramComments).toHaveBeenCalledWith(2);

        fireEvent.click(screen.getByTitle('Indietro'));
        expect(document.querySelector('.nitro-gram__single')).not.toBeNull();
        fireEvent.click(screen.getByTitle('Indietro'));
        expect(document.querySelector('.nitro-gram__profile')).not.toBeNull();
    });

    it('queues a freshly published post on top of the home feed without reloading it', async () => {
        render(<GramView />);
        act(() => openPearPhoneApp('gram'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2));

        const onNewPost = vi.mocked(useMessageEvent).mock.calls.find((call) => call[0] === GramNewPostEvent)[1];
        const push = (data: GramNewPost) => act(() => onNewPost({ getParser: () => ({ data }) } as never));

        push({ post: post(9, { userId: 8, username: 'Gamma' }), inHome: false });
        expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2);

        push({ post: post(7, { userId: 5, username: 'Beta', message: 'nuovo', url: '' }), inHome: true });
        const cards = Array.from(document.querySelectorAll('.nitro-gram__feed .nitro-gram__post'));
        expect(cards).toHaveLength(3);
        expect(cards[0].getAttribute('data-post-id')).toBe('7');
        expect(fetchGramFeed).toHaveBeenCalledTimes(1);

        push({ post: post(7, { userId: 5, username: 'Beta', message: 'nuovo', url: '' }), inHome: true });
        expect(document.querySelectorAll('.nitro-gram__feed .nitro-gram__post')).toHaveLength(3);
    });

    it('shows a scroll track and a "more below" hint that goes away after the first flip', async () => {
        render(<GramView />);
        act(() => openPearPhoneApp('gram'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2));

        const feed = document.querySelector<HTMLElement>('.nitro-gram__feed');
        const hint = document.querySelector('.nitro-gram__hint');
        expect(document.querySelector('.nitro-gram__scroll-thumb')).not.toBeNull();
        expect(hint).not.toHaveClass('nitro-gram__hint--seen');

        Object.defineProperty(feed, 'clientHeight', { value: 300, configurable: true });
        Object.defineProperty(feed, 'scrollHeight', { value: 600, configurable: true });
        feed.scrollTop = 300;
        fireEvent.scroll(feed);

        expect(hint).toHaveClass('nitro-gram__hint--seen');
        expect(document.querySelector<HTMLElement>('.nitro-gram__scroll-thumb').style.top).toBe('50%');
        expect(document.querySelector<HTMLElement>('.nitro-gram__scroll-thumb').style.height).toBe('50%');
    });

    it('opens the chat from another user\'s profile: the thread for a friend, the messenger home for anyone else', async () => {
        vi.mocked(fetchGramProfile).mockResolvedValue({ userId: 5, username: 'Beta', figure: 'hr-200', motto: '', postCount: 1, followerCount: 0, followingCount: 0, followedByMe: false });

        render(<GramView />);
        act(() => openPearPhoneApp('gram'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2));

        fireEvent.click(document.querySelectorAll('.nitro-gram__author')[1]);
        await waitFor(() => expect(document.querySelector('.nitro-gram__profile-actions')).not.toBeNull());
        expect(screen.getByRole('button', { name: 'Segui' })).not.toBeNull();

        getFriend.mockReturnValue({ id: 5 });
        fireEvent.click(screen.getByRole('button', { name: 'Messaggio' }));
        expect(CreateLinkEvent).toHaveBeenCalledWith('friends-messenger/5');
        expect(getPearPhoneApp()).toBe('gram');

        getFriend.mockReturnValue(undefined);
        fireEvent.click(screen.getByRole('button', { name: 'Messaggio' }));
        expect(CreateLinkEvent).toHaveBeenCalledTimes(1);
        expect(getPearPhoneApp()).toBe('messenger');
    });

    it('publishes a text post from the "+" in the header and comes back to the fresh feed', async () => {
        vi.mocked(publishGramText).mockResolvedValue({ page: 0, userId: -1, hasMore: false, posts: [ post(3, { url: '', message: 'ciao hotel', commentCount: 0 }) ] });

        render(<GramView />);
        act(() => openPearPhoneApp('gram'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2));

        fireEvent.click(screen.getByTitle('Nuovo post'));
        expect(document.querySelectorAll('.nitro-gram__choice')).toHaveLength(2);
        expect(screen.queryByTitle('Nuovo post')).toBeNull();

        fireEvent.click(document.querySelectorAll('.nitro-gram__choice')[1]);
        const box = screen.getByPlaceholderText('Cosa succede in hotel?');
        expect(document.querySelector('.nitro-gram__publish')).toBeDisabled();

        fireEvent.change(box, { target: { value: 'ciao hotel' } });
        fireEvent.click(document.querySelector('.nitro-gram__publish'));

        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(1));
        expect(publishGramText).toHaveBeenCalledWith('ciao hotel');
        expect(document.querySelector('.nitro-gram__text')).toHaveTextContent('ciao hotel');
        expect(screen.queryByTitle('Nuovo post')).not.toBeNull();
    });
});
