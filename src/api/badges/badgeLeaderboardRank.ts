import { BadgeLeaderboardResponse } from './BadgeLeaderboardApi';

/* The server does not send the rank with the profile: it is read from the badge
   leaderboard the client already caches (viewer entry for the own user, top entries
   for anybody else). -1 = unknown, which hides the "(#N)". */
export const getBadgesRank = (leaderboard: BadgeLeaderboardResponse | null, userId: number): number => {
    const board = leaderboard?.leaderboards?.totalBadges;

    if (!board || !Number.isInteger(userId) || userId <= 0) return -1;

    if (leaderboard.viewerUserId === userId) {
        const rank = board.viewerEntry?.rank;

        if (Number.isInteger(rank) && rank > 0) return rank;
    }

    const entry = (board.entries || []).find((candidate) => candidate && candidate.userId === userId);

    return entry && Number.isInteger(entry.rank) && entry.rank > 0 ? entry.rank : -1;
};
