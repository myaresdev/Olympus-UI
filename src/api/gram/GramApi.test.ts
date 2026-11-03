import { describe, expect, it, vi } from 'vitest';
import { GramLikeComposer } from '@olympus/renderer';
import { SendMessageComposer } from '../nitro/SendMessageComposer';
import { applyGramPostUpdate, GramPost, sendGramLike } from './GramApi';

vi.mock('../nitro/SendMessageComposer', () => ({
    SendMessageComposer: vi.fn()
}));

const post = (postId: number, likeCount = 0): GramPost => ({
    postId,
    userId: 1,
    username: 'Ares',
    figure: 'hr-100',
    roomId: 7,
    roomName: 'Lobby',
    timestamp: 1_700_000_000,
    url: `https://img/${postId}.png`,
    message: '',
    likeCount,
    commentCount: 0,
    likedByMe: false
});

describe('applyGramPostUpdate', () => {
    it('refreshes only the counters of the updated post', () => {
        const posts = [post(1), post(2, 3)];

        const next = applyGramPostUpdate(posts, { postId: 2, likeCount: 4, commentCount: 1, likedByMe: true });

        expect(next[0]).toBe(posts[0]);
        expect(next[1]).toEqual({ ...posts[1], likeCount: 4, commentCount: 1, likedByMe: true });
    });

    it('returns the same list when the photo is not on screen', () => {
        const posts = [post(1)];

        expect(applyGramPostUpdate(posts, { postId: 9, likeCount: 1, commentCount: 0, likedByMe: false })).toBe(posts);
    });
});

describe('sendGramLike', () => {
    it('sends the like composer for the photo', () => {
        sendGramLike(5, true);

        expect(SendMessageComposer).toHaveBeenCalledTimes(1);
        expect(vi.mocked(SendMessageComposer).mock.calls[0][0]).toBeInstanceOf(GramLikeComposer);
    });
});
