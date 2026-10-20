import { describe, expect, it, vi } from 'vitest';

vi.mock('@olympus/renderer', () => ({ GetSessionDataManager: () => null }));

import { FurniCategory } from './FurniCategory';
import { FURNI_MAIN_FILTER, FURNI_TYPE_OPTIONS, matchesMainFilter, matchesTypeFilter } from './FurnitureFilter';

const item = (overrides: Record<string, unknown> = {}) =>
    ({
        type: 1,
        category: FurniCategory.DEFAULT,
        isWallItem: false,
        getLastItem: () => ({ isTradable: true, recyclable: false, stuffData: { uniqueNumber: 0 } }),
        ...overrides
    }) as any;

const data = (overrides: Record<string, unknown> = {}) =>
    ({
        className: 'chair',
        category: 'seat',
        furniLine: '',
        canSitOn: false,
        canLayOn: false,
        canStandOn: false,
        tileSizeX: 1,
        tileSizeY: 1,
        tileSizeZ: 1,
        ...overrides
    }) as any;

describe('FurnitureFilter', () => {
    it('splits furniture by placement and keeps room layouts out of the wall items', () => {
        const wallpaper = item({ isWallItem: true, category: FurniCategory.WALL_PAPER });
        const poster = item({ isWallItem: true, category: FurniCategory.POSTER });

        expect(matchesMainFilter(wallpaper, FURNI_MAIN_FILTER.WALL)).toBe(false);
        expect(matchesMainFilter(wallpaper, FURNI_MAIN_FILTER.ROOM_LAYOUT)).toBe(true);
        expect(matchesMainFilter(poster, FURNI_MAIN_FILTER.WALL)).toBe(true);
        expect(matchesMainFilter(poster, FURNI_MAIN_FILTER.FLOOR)).toBe(false);
        expect(matchesMainFilter(poster, FURNI_MAIN_FILTER.ALL)).toBe(true);
    });

    it('matches types from the furniture data and the last item', () => {
        expect(matchesTypeFilter(item(), 'any', null)).toBe(true);
        expect(matchesTypeFilter(item(), 'sittable', data({ canSitOn: true }))).toBe(true);
        expect(matchesTypeFilter(item(), 'sittable', data())).toBe(false);
        expect(matchesTypeFilter(item(), 'wired', data({ className: 'wf_trg_enter_room' }))).toBe(true);
        expect(matchesTypeFilter(item(), 'tiles_or_rugs', data({ category: 'rug' }))).toBe(true);
        expect(matchesTypeFilter(item(), 'tiles_or_rugs', data({ canStandOn: true, tileSizeX: 2, tileSizeY: 2, tileSizeZ: 0.1 }))).toBe(true);
        expect(matchesTypeFilter(item(), 'tradable', null)).toBe(true);
        expect(matchesTypeFilter(item(), 'non_tradable', null)).toBe(false);
        expect(matchesTypeFilter(item({ getLastItem: () => ({ isTradable: true, stuffData: { uniqueNumber: 7 } }) }), 'ltd', null)).toBe(true);
        expect(matchesTypeFilter(item({ category: FurniCategory.POST_IT }), 'stickies', null)).toBe(true);
    });

    it('offers only room layout types for room layouts', () => {
        expect(FURNI_TYPE_OPTIONS.room_layout).toEqual(['any', 'floors', 'wallpapers', 'landscape']);
        expect(FURNI_TYPE_OPTIONS.wall_items).not.toContain('sittable');
    });
});
