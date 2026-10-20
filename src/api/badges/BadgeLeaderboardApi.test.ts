import { GetBadgeLeaderboardComposer } from '@olympus/renderer';
import { describe, expect, it, vi } from 'vitest';
import { mockEventDispatcher } from '../../olympus-renderer.mock';
import { SendMessageComposer } from '../nitro/SendMessageComposer';
import { BadgeLeaderboardResponse, fetchBadgeLeaderboard, getCachedBadgeLeaderboard, getCachedBadgeRarityStat } from './BadgeLeaderboardApi';

vi.mock('../nitro/SendMessageComposer', () => ({ SendMessageComposer: vi.fn() }));

const send = vi.mocked(SendMessageComposer);

const emptyBoard = () => ({ entries: [], totalPlayers: 0 });

const payload = (): BadgeLeaderboardResponse => ({
    viewerUserId: 7,
    badgeStats: [ { badgeCode: 'ACH_1', ownerCount: 120, rarity: 'common' }, { badgeCode: 'ONE', ownerCount: 1, rarity: 'unique' } ],
    thresholds: { commonMinOwners: 51, rareMinOwners: 11, epicMinOwners: 4, legendaryMinOwners: 3, mythicalMinOwners: 2, uniqueOwners: 1 },
    leaderboards: {
        totalBadges: { entries: [ { userId: 7, username: 'me', figure: 'hr-7', score: 3, rank: 1 } ], totalPlayers: 1 },
        achievementLevel: emptyBoard(),
        rarity: { common: emptyBoard(), rare: emptyBoard(), epic: emptyBoard(), legendary: emptyBoard(), mythical: emptyBoard(), unique: emptyBoard() }
    }
});

const reply = (data: BadgeLeaderboardResponse) => mockEventDispatcher.dispatchEvent({ type: 'BadgeLeaderboardEvent', getParser: () => ({ data }) } as any);

describe('BadgeLeaderboardApi', () => {
    it('requests the leaderboard over the socket and caches the reply with its rarity stats', async () => {
        send.mockClear();

        const pending = fetchBadgeLeaderboard(true);

        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][0]).toBeInstanceOf(GetBadgeLeaderboardComposer);

        reply(payload());

        const result = await pending;

        expect(result.viewerUserId).toBe(7);
        expect(getCachedBadgeLeaderboard()).toBe(result);
        expect(getCachedBadgeRarityStat('ONE')).toEqual({ badgeCode: 'ONE', ownerCount: 1, rarity: 'unique' });
        expect(getCachedBadgeRarityStat('MISSING')).toBeNull();
    });

    it('serves the cached value without a new request unless forced', async () => {
        send.mockClear();

        await expect(fetchBadgeLeaderboard()).resolves.toBe(getCachedBadgeLeaderboard());
        expect(send).not.toHaveBeenCalled();

        const forced = fetchBadgeLeaderboard(true);
        expect(send).toHaveBeenCalledTimes(1);

        const fresh = payload();
        fresh.viewerUserId = 9;
        reply(fresh);

        await expect(forced).resolves.toMatchObject({ viewerUserId: 9 });
        expect(getCachedBadgeLeaderboard().viewerUserId).toBe(9);
    });
});
