import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (relative: string) => readFileSync(join(process.cwd(), relative), 'utf8').replace(/\r\n/g, '\n');

describe('navigator shell', () => {
    const view = read('src/components/navigator/NavigatorView.tsx');
    const sidebar = read('src/components/navigator/views/NavigatorSidebarView.tsx');

    it('is a NitroCard with a brand header, pill tabs, a sidebar and a results column', () => {
        expect(view).toContain('<NitroCardView className="nitro-navigator-window');
        expect(view).not.toContain('<DraggableWindow');
        expect(view).not.toContain('calc(100vw');
        expect(view).toContain('NitroCardHeaderView headerText=""');
        expect(view).toContain('nitro-navigator-header-brand');
        expect(view).toContain("headerSubtitle !== 'navigator.header.subtitle'");
        expect(view).toContain("classNames={['nitro-navigator-tabs-shell']}");
        expect(view).toContain('NAVIGATOR_TAB_ICONS[context.code]');
        expect(view).toContain('<NavigatorSidebarView searches={navigatorSearches || []} />');
        expect(view).toContain('aria-label={navigatorLabel}');
        expect(view).toContain('aria-busy={isFetching}');
    });

    it('narrows the browse view to the block chosen in the sidebar', () => {
        expect(view).toContain('allResults.filter((result) => result.code === sectionCode)');
        expect(view).toContain('canNarrow={allResults.length > 1 && !sectionCode}');
        expect(sidebar).toContain("useNavigatorUiStore.getState().setSection(entry.section)");
    });

    it('only offers views Arcturus answers by name', () => {
        // NavigatorManager.getRoomsForCategory + the filter map: anything else returns nothing.
        const views = [...sidebar.matchAll(/view: '([a-z_]+)'/g)].map((match) => match[1]);
        const known = ['hotel_view', 'official_view', 'roomads_view', 'myworld_view', 'favorites', 'my', 'history_freq', 'my_groups', 'with_rights', 'with_friends', 'highest_score', 'popular'];

        expect(views.length).toBeGreaterThan(0);
        expect(views.filter((code) => !known.includes(code))).toEqual([]);
    });

    it('keeps the two footer actions with a title and a subtitle each', () => {
        expect(view).toContain('nitro-navigator-action-create');
        expect(view).toContain('nitro-navigator-action-random');
        expect(view).toContain('nitro-navigator-action-promote');
        expect(view).toContain("LocalizeText('navigator.createroom.create')");
        expect(view).toContain("LocalizeText('navigator.random.room')");
        expect(view).toContain('nitro-navigator-action-subtitle');
    });
});
