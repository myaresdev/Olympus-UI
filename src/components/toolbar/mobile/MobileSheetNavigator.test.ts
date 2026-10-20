import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../api', () => ({
    LocalizeText: (key: string) => key,
    localizeWithFallback: (key: string, fallback: string) => fallback,
    SendMessageComposer: vi.fn(),
    TryVisitRoom: vi.fn()
}));
vi.mock('../../../common', () => ({ LayoutRoomThumbnailView: () => null }));
vi.mock('../../../hooks', () => ({ useMessageEvent: vi.fn(), useNavigatorData: () => ({ categories: [] }) }));

import { narrowResults, SECTIONS } from './MobileSheetNavigator';

const list = (code: string) => ({ code, data: '', rooms: [] }) as never;

describe('SECTIONS', () => {
    it('puts popular, own rooms and official first, where a phone reaches without scrolling', () => {
        expect(SECTIONS.slice(0, 3).map((entry) => entry.key)).toEqual(['popular', 'my', 'official_view']);
        expect(new Set(SECTIONS.map((entry) => entry.key)).size).toBe(SECTIONS.length);
    });
});

describe('narrowResults', () => {
    const results = [list('popular'), list('${navigator.flatcategory.global.GAMES}'), list('official')];

    it('keeps only the block of the chosen section when the server sent it', () => {
        expect(narrowResults(results, 'popular')).toEqual([results[0]]);
        expect(narrowResults(results, '${navigator.flatcategory.global.GAMES}')).toEqual([results[1]]);
    });

    it('shows everything when there is no section or the section has no block', () => {
        expect(narrowResults(results, '')).toBe(results);
        expect(narrowResults(results, 'missing')).toBe(results);
    });
});
