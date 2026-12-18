import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The shortcuts under the purse wear the shared pill of FlatForms.css, like the
 * HC badge above them. Their own sheet only lays them out.
 */
describe('flat side pills', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatSidePills.css');
    const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const entry = read('src/index.tsx');
    const views = ['src/components/events-schedule/EventsPillView.tsx'].map(read);
    const rule = (selector: string) => css.match(new RegExp(`\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('is loaded after the shared forms sheet it builds on', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets).toContain('./css/theme/FlatSidePills.css');
        expect(stylesheets.indexOf('./css/theme/FlatSidePills.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatForms.css'));
    });

    it('touches nothing outside .side-pills', () => {
        const selectors = code.match(/^[^\s@}][^{]*\{/gm) ?? [];

        expect(selectors.length).toBeGreaterThan(4);
        for (const selector of selectors) expect(selector).toMatch(/^\.side-pills/);
    });

    it('leaves the skin to the shared pill: no fill, border, shadow or fixed colour of its own', () => {
        expect(code).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(code).not.toMatch(/\brgba?\(/);
        expect(code).not.toMatch(/^\s*(background|border|box-shadow)[\w-]*:/m);
    });

    it('zooms with the dock, stays within the purse width and lets only the pills take the pointer', () => {
        const row = rule('.side-pills');

        expect(row).toContain('zoom: var(--tb-dock-scale);');
        expect(row).toContain('max-width: 270px;');
        expect(row).toContain('justify-content: flex-end;');
        expect(row).toContain('pointer-events: none;');
        expect(rule('.side-pills .side-pills__pill')).toContain('pointer-events: auto;');
        expect(read('src/components/purse/PurseView.tsx')).toContain('export const PURSE_WIDTH = 270;');
    });

    it('cuts the free text of the growing pill instead of pushing the others out', () => {
        expect(rule('.side-pills .side-pills__pill--grow')).toContain('flex: 0 1 auto;');
        expect(rule('.side-pills .side-pills__label')).toContain('text-overflow: ellipsis;');
    });

    it('draws the glyphs from the theme tokens', () => {
        expect(rule('.side-pills .side-pills__icon')).toContain('color: var(--ui-accent-border);');
    });

    it('has the shortcut view on the shared pill, with no hard-coded Tailwind colours left', () => {
        for (const view of views) {
            expect(view).toContain('className="side-pills"');
            expect(view).toContain('ui-pill ui-pill--sm side-pills__pill');
            expect(view).not.toMatch(/(bg|border|text)-\[#/);
        }
    });
});
