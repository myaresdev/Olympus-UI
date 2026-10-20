import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The purse is a quarter ring in the top-right corner: solid white band with an
 * accent stripe outside, round action pills in the hollow, red logout, HC badge
 * under the right end. The sheet only paints what PurseView.tsx computes.
 */
describe('flat purse arc', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatPurse.css');
    const entry = read('src/index.tsx');
    const chrome = read('src/css/theme/FlatChrome.css');
    const view = read('src/components/purse/PurseView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the AIR purse sheet and the F4 chrome rules with one scoped sheet', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets).toContain('./css/theme/FlatPurse.css');
        expect(stylesheets).not.toContain('./css/purse/PurseView.css');
        expect(stylesheets.indexOf('./css/theme/FlatPurse.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatChrome.css'));
        expect(chrome).not.toContain('nitro-purse');
        expect(css).not.toContain('nitro-purse');
    });

    it('touches nothing outside .purse-arc', () => {
        const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/^[^\s@}][^{]*\{/gm) ?? [];

        expect(selectors.length).toBeGreaterThan(10);
        for (const selector of selectors) expect(selector).toMatch(/^\.purse-arc/);
    });

    it('sizes the box to the geometry and scales it with the dock', () => {
        const box = rule('.purse-arc');

        expect(view).toContain('export const PURSE_WIDTH = 270;');
        expect(view).toContain('export const PURSE_HEIGHT = 256;');
        expect(box).toContain('width: 270px;');
        expect(box).toContain('height: 256px;');
        expect(box).toContain('zoom: var(--tb-dock-scale);');
        expect(box).toContain('pointer-events: none;');
        for (const part of ['.purse-arc__cell', '.purse-arc__bubble', '.purse-arc__club']) expect(rule(part)).toContain('pointer-events: auto;');
    });

    it('paints a solid white band with border-coloured separators and a grey shadow', () => {
        expect(rule('.purse-arc__band-fill')).toContain('fill: var(--ui-surface);');
        expect(css.match(/drop-shadow/g)).toHaveLength(1);
        expect(rule('.purse-arc__club-fill')).toContain('drop-shadow');
        expect(rule('.purse-arc__cell-rim')).toContain('stroke: var(--ui-border);');
        expect(css).not.toContain('purse-arc__tail');
        expect(css).not.toContain('purse-arc__glow');
        expect(css).not.toContain('backdrop-filter');
        expect(css).not.toContain('color-mix');
        expect(css).not.toContain('url(#');
    });

    it('runs the club bar outside the band and up its end face; only the accent fill glows', () => {
        expect(rule('.purse-arc__club-track')).toContain('stroke: var(--ui-pill-fill);');
        expect(rule('.purse-arc__club-fill')).toContain('stroke: var(--ui-accent);');
        expect(rule('.purse-arc__club-fill')).toContain('drop-shadow(0 0 10px rgba(255, 198, 56, .8))');
        expect(rule('.purse-arc__club-track')).toContain('stroke-width: 9;');
        expect(rule('.purse-arc__club-fill')).toContain('stroke-width: 9;');
        expect(view).toContain('PURSE_CLUB_BAR_WIDTH = 9');
        expect(view).toContain('PURSE_CLUB_BAR_CORNER = PURSE_CAP + PURSE_CLUB_BAR_GAP');
        expect(rule('.purse-arc__club-track')).toContain('stroke-linecap: round;');
        expect(rule('.purse-arc__club-fill')).toContain('stroke-linecap: round;');
        expect(view).toContain('PURSE_CLUB_BAR_RADIUS = PURSE_R_OUT + PURSE_CLUB_BAR_GAP');
        expect(view).toContain('pathLength={1}');
        expect(view).toContain('strokeDasharray: `${clubFraction} 1`');
    });

    it('keeps the 15px sprites at exactly 2x and the amount bold', () => {
        const icon = rule('.purse-arc__cell-icon');

        expect(icon).toContain('width: 30px;');
        expect(icon).toContain('image-rendering: pixelated;');
        expect(rule('.purse-arc__cell-amount')).toContain('font-weight: 700;');
        expect(rule('.purse-arc__cell-amount--long')).toContain('font-size: 11px;');
        expect(view).toContain('PURSE_LONG_AMOUNT = 5');
    });

    it('paints the pills like the dock spheres and logout like the close button', () => {
        const bubble = rule('.purse-arc__bubble');

        expect(bubble).toContain('width: 32px;');
        expect(bubble).toContain('border-radius: var(--ui-radius-pill);');
        expect(bubble).toContain('background: var(--ui-pill-fill);');
        expect(rule('.purse-arc__bubble--logout')).toContain('linear-gradient(180deg, #ff6b6b 0%, var(--ui-danger) 100%)');
        expect(rule('.purse-arc__badge')).toContain('background: var(--ui-danger);');
        expect(rule('.purse-arc__badge')).toContain('box-shadow: 0 0 0 2px var(--ui-surface);');
    });

    it('hangs the HC badge under the bar corner, at the box edge, and leaves no settings menu in the sheet', () => {
        expect(view).toContain('export const PURSE_CX = 240;');
        expect(rule('.purse-arc__club')).toContain('right: 2px;');
        expect(css).not.toContain('.purse-arc__menu');
        expect(rule('.purse-arc__club-icon')).toContain('width: 24px;');
    });
});
