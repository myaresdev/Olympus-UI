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

    it('keeps the counter on one line and the effect and font tiles at their width', () => {
        // .ui-note breaks anywhere and .ui-tile states min-width: 0 outside any layer, so
        // the counter wrapped to "0/1 5" and Tailwind's min-w-[130px] never applied.
        expect(view).toContain('className="ui-note customize-nick-icon-window__counter"');
        expect(view).not.toContain('min-w-[130px]');
        expect(view.match(/ui-tile ui-tile--center customize-nick-icon-window__choice/g)).toHaveLength(2);
        expect(css).toMatch(/\.customize-nick-icon-window__counter \{[^}]*white-space: nowrap/);
        expect(css).toMatch(/\.customize-nick-icon-window__choice \{[^}]*flex: 0 0 130px/);
    });

    it('localizes what was still written in the markup', () => {
        expect(view).toContain("ni('prefix.emoji.remove', 'Togli')");
        expect(view).toContain("ni('prefix.custom.suffix', 'personalizzato')");
        expect(view).toContain("ni('price.credits', 'crediti')");
        expect(view).not.toMatch(/>\s*Togli\s*</);
    });
});
