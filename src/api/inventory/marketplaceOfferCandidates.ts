import { FurnitureItem } from './FurnitureItem';

const MULTI_OFFER_HARD_CAP = 250;

/**
 * The copies of `item` that can go into one multi-item offer: same type, unlocked, sellable and
 * not a limited edition (every LTD copy is numbered, so it stays a single offer).
 */
export const collectOfferCandidates = (item: FurnitureItem, pool: FurnitureItem[]): FurnitureItem[] => {
    if (!item || !item.sellable || item.locked) return [];

    const isLimited = (candidate: FurnitureItem) => (candidate.stuffData?.uniqueNumber ?? 0) > 0;

    if (isLimited(item)) return [item];

    const copies = (pool ?? []).filter(
        (candidate) =>
            candidate &&
            candidate.type === item.type &&
            candidate.isWallItem === item.isWallItem &&
            candidate.sellable &&
            !candidate.locked &&
            !isLimited(candidate)
    );

    if (!copies.some((candidate) => candidate.id === item.id)) copies.unshift(item);

    return copies;
};

export const clampOfferAmount = (amount: number, available: number): number => {
    const max = Math.min(Math.max(available, 1), MULTI_OFFER_HARD_CAP);

    if (!Number.isFinite(amount)) return 1;

    return Math.min(Math.max(Math.floor(amount), 1), max);
};
