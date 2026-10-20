import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Every scroll container of the interface wears the same flat bar. Its hover
 * takes the warm accent of the palette, never the blue primary, and the hand
 * cursor is declared on the bar itself: Chromium honours the cursor of a
 * styled (::-webkit-scrollbar) scrollbar part, so the rule has to sit on the
 * pseudo-elements, not on the scrolling element.
 */
describe('flat scrollbar', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatScrollbar.css');
    const entry = read('src/index.tsx');
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = body
        .split('}')
        .map((block) => block.split('{'))
        .filter((parts) => parts.length === 2)
        .map(([selectors, declarations]) => ({
            selectors: selectors.split(',').map((selector) => selector.trim()).filter(Boolean),
            declarations: declarations.split(';').map((declaration) => declaration.trim()).filter(Boolean)
        }));
    const ruleFor = (selector: string) => rules.find((rule) => rule.selectors.includes(selector));

    it('loads after the classic bar it restyles', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatScrollbar.css')).toBeGreaterThan(stylesheets.indexOf('./css/common/ClassicScrollbar.css'));
    });

    it('colours the hovered and dragged thumb with the accent, not the primary blue', () => {
        expect(ruleFor(':root')?.declarations).toContain('--flat-scrollbar-thumb-hover: var(--ui-accent)');
        expect(ruleFor(':root')?.declarations).toContain('--flat-scrollbar-thumb-active: var(--ui-accent-strong)');
        expect(body).not.toContain('--ui-primary');
    });

    it('shows the hand over the native thumb and track, on both axes', () => {
        for (const part of ['thumb', 'track'])
        {
            const rule = ruleFor(`.has-classic-scrollbar *::-webkit-scrollbar-${part}`);

            expect(rule?.declarations).toContain('cursor: pointer !important');
            expect(rule?.selectors).toContain(`.has-classic-scrollbar::-webkit-scrollbar-${part}:vertical`);
            expect(rule?.selectors).toContain(`.has-classic-scrollbar *::-webkit-scrollbar-${part}:horizontal`);
        }
    });

    it('shows the hand over the bar ClassicScrollAreaView draws', () => {
        expect(ruleFor('.nitro-classic-scrollbar-thumb')?.declarations).toContain('cursor: pointer');
        expect(ruleFor('.nitro-classic-scrollbar-track')?.declarations).toContain('cursor: pointer');
    });
});
