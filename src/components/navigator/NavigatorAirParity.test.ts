import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (relative: string) => readFileSync(join(process.cwd(), relative), 'utf8').replace(/\r\n/g, '\n');

/**
 * What survives of the AIR navigator: its behaviour (explicit submit, a dropmenu
 * rather than a native select, the random-room link) and the room info bubble,
 * which still draws itself in NavigatorView.css. The window chrome moved to
 * theme/FlatNavigator.css and is covered there.
 */
describe('navigator AIR behaviour contract', () => {
    it('keeps the AIR random-room link and drops the bitmap shell', () => {
        const view = read('src/components/navigator/NavigatorView.tsx');
        const css = read('src/css/navigator/NavigatorView.css');

        expect(view).toContain('ForwardToSomeRoomMessageComposer');
        expect(view).not.toContain('FindNewFriendsMessageComposer');
        expect(view).not.toContain('nitro-navigator-air__skin');
        expect(view).not.toContain('data-air-frame');
        expect(css).not.toContain('.nitro-navigator-air__skin {');
        expect(css).not.toContain('tab-3-default-left.png');
        expect(css).not.toContain('create-room.png');
    });

    it('searches only on explicit submit rather than a live debounce', () => {
        const search = read('src/components/navigator/views/search/NavigatorSearchView.tsx');

        expect(search).toContain('onSubmit');
        expect(search).not.toContain('300');
        expect(search).not.toContain('setTimeout');
    });

    it('uses a listbox dropmenu instead of a native select for search filters', () => {
        const filter = read('src/components/navigator/views/search/NavigatorFilterChipsView.tsx');

        expect(filter).not.toContain('<select');
        expect(filter).toContain('role="listbox"');
        expect(filter).toContain('nitro-navigator-filter-list');
    });

    it('centres the room info bubble on its real height like RoomInfoPopup.showAt', () => {
        const store = read('src/hooks/navigator/navigatorRoomInfoPopupStore.ts');
        const popup = read('src/components/navigator/views/search/NavigatorRoomInfoPopupView.tsx');
        const css = read('src/css/navigator/NavigatorView.css');

        // AIR does `new Point(x, y - _window.height / 2)` after populate() sized the window, so the
        // store may only keep the raw anchor and the view divides the measured height.
        expect(store).not.toContain('POPUP_HEIGHT');
        expect(store).toContain('y: point.y\n');
        expect(store).toContain('{ x: rect.right - 6, y: midY + 56 }');
        expect(store).toContain('{ x: rect.right + 20, y: midY }');
        expect(popup).toContain("transform: 'translateY(-50%)'");
        expect(css).toContain('bubble-7.png');
        expect(css).toContain('width: 374px');
    });
});
