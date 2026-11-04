/* @vitest-environment jsdom */

import { GetSessionDataManager } from '@olympus/renderer';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchGramComments, fetchGramFeed, GramPost, publishGramText } from '../../../api';
import { closePearPhone, openPearPhoneApp } from '../../../state/pearPhone';
import { GramView } from './GramView';

vi.mock('../../../hooks', () => ({ useMessageEvent: vi.fn() }));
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
        vi.mocked(fetchGramFeed).mockResolvedValue({ page: 0, userId: 0, hasMore: false, posts: [ post(2), post(1, { userId: 5, username: 'Beta', url: '', message: 'solo testo', commentCount: 0 }) ] });
    });

    afterEach(() => {
        cleanup();
        closePearPhone();
        vi.clearAllMocks();
    });

    it('shows the feed as Instagram cards: picture or text, likes line, comments link, stories for the authors', async () => {
        render(<GramView />);
        act(() => openPearPhoneApp('gram'));

        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2));

        const [photo, text] = Array.from(document.querySelectorAll('.nitro-gram__post'));
        expect(photo.querySelector('.nitro-gram__photo img')).toHaveAttribute('src', 'https://img/2.png');
        expect(photo.querySelector('.nitro-gram__likes')).toHaveTextContent('3 mi piace');
        expect(photo.querySelector('.nitro-gram__link')).toHaveTextContent('Vedi tutti i 2 commenti');
        expect(text.classList.contains('nitro-gram__post--text')).toBe(true);
        expect(text.querySelector('.nitro-gram__text')).toHaveTextContent('solo testo');
        expect(text.querySelector('.nitro-gram__link')).toHaveTextContent('Aggiungi un commento...');
        expect(document.querySelectorAll('.nitro-gram__story')).toHaveLength(2);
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

    it('switches between the hotel feed, the friends feed and my profile from the tab bar', async () => {
        render(<GramView />);
        act(() => openPearPhoneApp('gram'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2));
        expect(fetchGramFeed).toHaveBeenLastCalledWith(0, 0);
        expect(screen.getByTitle('Tutto l\'hotel')).toHaveClass('nitro-gram__tab--active');

        vi.mocked(fetchGramFeed).mockResolvedValue({ page: 0, userId: -1, hasMore: false, posts: [] });
        fireEvent.click(screen.getByTitle('Amici'));

        await waitFor(() => expect(document.querySelector('.nitro-gram__notice')).toHaveTextContent('I tuoi amici non hanno ancora pubblicato nulla.'));
        expect(fetchGramFeed).toHaveBeenLastCalledWith(0, -1);
        expect(document.querySelector('.nitro-gram__heading')).toHaveTextContent('Amici');
        expect(screen.getByTitle('Amici')).toHaveClass('nitro-gram__tab--active');

        vi.mocked(fetchGramFeed).mockResolvedValue({ page: 0, userId: 1, hasMore: false, posts: [ post(2) ] });
        fireEvent.click(screen.getByTitle('Il mio profilo'));

        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__profile .nitro-gram__thumb')).toHaveLength(1));
        expect(fetchGramFeed).toHaveBeenLastCalledWith(0, 1);
        expect(document.querySelector('.nitro-gram__profile-name')).toHaveTextContent('Ares');
        expect(screen.getByTitle('Il mio profilo')).toHaveClass('nitro-gram__tab--active');
        expect(document.querySelector<HTMLElement>('.nitro-gram__feed').hidden).toBe(true);

        vi.mocked(fetchGramFeed).mockResolvedValue({ page: 0, userId: 0, hasMore: false, posts: [ post(2), post(1) ] });
        fireEvent.click(screen.getByTitle('Tutto l\'hotel'));

        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__feed .nitro-gram__post')).toHaveLength(2));
        expect(fetchGramFeed).toHaveBeenLastCalledWith(0, 0);
        expect(document.querySelector('.nitro-gram__profile')).toBeNull();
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

    it('publishes a text post from the round "+" and comes back to the fresh feed', async () => {
        vi.mocked(publishGramText).mockResolvedValue({ page: 0, userId: 0, hasMore: false, posts: [ post(3, { url: '', message: 'ciao hotel', commentCount: 0 }) ] });

        render(<GramView />);
        act(() => openPearPhoneApp('gram'));
        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(2));

        fireEvent.click(document.querySelector('.nitro-gram__add'));
        expect(document.querySelectorAll('.nitro-gram__choice')).toHaveLength(2);
        expect(document.querySelector('.nitro-gram__add')).toBeNull();

        fireEvent.click(document.querySelectorAll('.nitro-gram__choice')[1]);
        const box = screen.getByPlaceholderText('Cosa succede in hotel?');
        expect(document.querySelector('.nitro-gram__publish')).toBeDisabled();

        fireEvent.change(box, { target: { value: 'ciao hotel' } });
        fireEvent.click(document.querySelector('.nitro-gram__publish'));

        await waitFor(() => expect(document.querySelectorAll('.nitro-gram__post')).toHaveLength(1));
        expect(publishGramText).toHaveBeenCalledWith('ciao hotel');
        expect(document.querySelector('.nitro-gram__text')).toHaveTextContent('ciao hotel');
        expect(document.querySelector('.nitro-gram__add')).not.toBeNull();
    });
});
