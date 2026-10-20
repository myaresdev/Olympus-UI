import { describe, expect, it } from 'vitest';
import { BadgeLeaderboardResponse } from './BadgeLeaderboardApi';
import { getBadgesRank } from './badgeLeaderboardRank';

const leaderboard = (viewerUserId: number, entries: Array<[number, number]>, viewerRank?: number): BadgeLeaderboardResponse =>
    ({
        viewerUserId,
        leaderboards: {
            totalBadges: {
                entries: entries.map(([userId, rank]) => ({ userId, rank, username: '', figure: '', score: 0 })),
                totalPlayers: 100,
                viewerEntry: viewerRank === undefined ? undefined : { userId: viewerUserId, rank: viewerRank }
            }
        }
    }) as unknown as BadgeLeaderboardResponse;

describe('getBadgesRank', () => {
    it('reads the own rank from the viewer entry', () => {
        expect(getBadgesRank(leaderboard(2, [[5, 1]], 42), 2)).toBe(42);
    });

    it('falls back to the top entries when the viewer entry is missing', () => {
        expect(
            getBadgesRank(
                leaderboard(2, [
                    [2, 7],
                    [5, 1]
                ]),
                2
            )
        ).toBe(7);
        expect(getBadgesRank(leaderboard(2, [[5, 1]]), 5)).toBe(1);
    });

    it('is -1 when the user is not ranked or the board is missing', () => {
        expect(getBadgesRank(leaderboard(2, [[5, 1]]), 9)).toBe(-1);
        expect(getBadgesRank(null, 2)).toBe(-1);
        expect(getBadgesRank(leaderboard(2, [[0, 3]]), 0)).toBe(-1);
    });
});
