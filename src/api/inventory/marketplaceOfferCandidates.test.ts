import { describe, expect, it } from 'vitest';
import { clampOfferAmount, collectOfferCandidates } from './marketplaceOfferCandidates';

const fake = (id: number, overrides: Record<string, unknown> = {}) =>
    ({ id, type: 10, isWallItem: false, sellable: true, locked: false, stuffData: { uniqueNumber: 0 }, ...overrides }) as any;

describe('marketplace offer candidates', () => {
    it('keeps only unlocked sellable copies of the same type', () => {
        const item = fake(1);
        const pool = [fake(1), fake(2), fake(3, { type: 11 }), fake(4, { locked: true }), fake(5, { sellable: false }), fake(6, { isWallItem: true })];

        expect(collectOfferCandidates(item, pool).map((candidate) => candidate.id)).toEqual([1, 2]);
    });

    it('never batches limited editions', () => {
        const ltd = fake(1, { stuffData: { uniqueNumber: 3 } });

        expect(collectOfferCandidates(ltd, [ltd, fake(2, { stuffData: { uniqueNumber: 4 } })])).toEqual([ltd]);
        expect(collectOfferCandidates(fake(1), [fake(1), fake(2, { stuffData: { uniqueNumber: 4 } })]).map((candidate) => candidate.id)).toEqual([1]);
    });

    it('always includes the clicked item and refuses an unsellable one', () => {
        expect(collectOfferCandidates(fake(9), [fake(2)]).map((candidate) => candidate.id)).toEqual([9, 2]);
        expect(collectOfferCandidates(fake(9, { locked: true }), [fake(9)])).toEqual([]);
    });

    it('clamps the amount between one and the available copies', () => {
        expect(clampOfferAmount(0, 5)).toBe(1);
        expect(clampOfferAmount(7, 5)).toBe(5);
        expect(clampOfferAmount(2.9, 5)).toBe(2);
        expect(clampOfferAmount(NaN, 5)).toBe(1);
        expect(clampOfferAmount(999, 999)).toBe(250);
    });
});
