import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CUSTOMIZE_RESPONSE_TIMEOUT_MS, CUSTOMIZE_TABS } from './CustomizeNickIconView';

/**
 * The identity window follows the settings windows: brand header (avatar, title,
 * subtitle of the open tab), a pill tablist under it, and no infinite spinner
 * when the emulator never answers REQUEST_NICK_ICONS.
 */
describe('customize identity window', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const view = read('src/components/customize/CustomizeNickIconView.tsx');
    const css = read('src/css/theme/FlatSmallWindows.css');

    it('has three plain tabs with a subtitle each', () => {
        expect(CUSTOMIZE_TABS.map((tab) => tab.label)).toEqual(['Icona', 'Prefisso', 'Ordine']);
        for (const tab of CUSTOMIZE_TABS) expect(tab.subtitle.length).toBeGreaterThan(5);
    });

    it('uses the brand header and a pill tablist instead of card tabs', () => {
        expect(view).toContain('className="ui-brand"');
        expect(view).toContain('role="tablist"');
        expect(view).not.toContain('NitroCardTabsView');
        expect(css).toContain('.customize-nick-icon-window__tabs {');
        expect(css).toContain('.customize-nick-icon-window__tab.is-active {');
    });

    it('gives up waiting for the emulator and offers a retry', () => {
        expect(CUSTOMIZE_RESPONSE_TIMEOUT_MS).toBeGreaterThanOrEqual(3000);
        expect(view).toContain('setHasTimedOut(true)');
        expect(view).toContain('Il server non ha risposto');
        expect(view).toContain('onClick={refreshCustomizeData}');
    });
});
