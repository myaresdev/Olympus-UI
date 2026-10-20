import { BadgeLeaderboardEvent, BadgeLeaderboardRarity, GetBadgeLeaderboardComposer, IBadgeLeaderboardBoard, IBadgeLeaderboardData, IBadgeLeaderboardEntry, IBadgeLeaderboardStat } from '@olympus/renderer';
import { awaitNitroResponse } from '../nitro-query/createNitroQuery';

export type BadgeRarityKey = BadgeLeaderboardRarity;
export type BadgeLeaderboardStat = IBadgeLeaderboardStat;
export type BadgeLeaderboardEntry = IBadgeLeaderboardEntry;
export type BadgeLeaderboardBoard = IBadgeLeaderboardBoard;
export type BadgeLeaderboardResponse = IBadgeLeaderboardData;

let cachePromise: Promise<BadgeLeaderboardResponse> = null;
let cacheValue: BadgeLeaderboardResponse = null;
let cacheStatsMap: Map<string, BadgeLeaderboardStat> = new Map();

const buildStatsMap = (response: BadgeLeaderboardResponse | null): Map<string, BadgeLeaderboardStat> => {
    const map = new Map<string, BadgeLeaderboardStat>();

    if (!response?.badgeStats?.length) return map;

    for (const stat of response.badgeStats) {
        if (!stat?.badgeCode) continue;

        map.set(stat.badgeCode, stat);
    }

    return map;
};

/* The leaderboard is served by the Olympus plugin over the game socket (header 9370),
   so it works without the CMS; the plugin caches the boards for a few minutes. */
export const fetchBadgeLeaderboard = async (force = false): Promise<BadgeLeaderboardResponse> => {
    if (!force) {
        if (cacheValue) return cacheValue;
        if (cachePromise) return cachePromise;
    }

    cachePromise = (async () => {
        const payload = await awaitNitroResponse<BadgeLeaderboardEvent, BadgeLeaderboardResponse>({
            request: () => new GetBadgeLeaderboardComposer(),
            parser: BadgeLeaderboardEvent,
            select: (event) => event.getParser().data
        });

        if (!payload) throw new Error('Empty badge leaderboard response.');

        cacheValue = payload;
        cacheStatsMap = buildStatsMap(payload);

        return payload;
    })();

    try {
        return await cachePromise;
    } finally {
        cachePromise = null;
    }
};

export const getCachedBadgeLeaderboard = (): BadgeLeaderboardResponse => {
    return cacheValue;
};

export const getCachedBadgeRarityStat = (badgeCode: string): BadgeLeaderboardStat => {
    if (!badgeCode) return null;

    return cacheStatsMap.get(badgeCode) || null;
};

export const ensureBadgeLeaderboardLoaded = async (): Promise<BadgeLeaderboardResponse> => {
    return fetchBadgeLeaderboard(false);
};
