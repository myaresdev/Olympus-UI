import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The Battle Pass in the flat skin, laid out like Habbo's reward track: season
 * card and track on top, tasks and their detail below, the editor in a window
 * of its own. Everything is drawn with the theme variables.
 */
describe('flat battle pass', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatBattlePass.css');
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const entry = read('src/index.tsx');
    const rule = (selector: string, sheet = body) => sheet.match(new RegExp(`(?<!,)\n\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';
    const narrow = body.slice(body.indexOf('@media (max-width: 720px)'));

    it('loads after the flat primitives it builds on', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatBattlePass.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatSkin.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatForms.css'));
    });

    it('touches nothing outside its two windows', () => {
        const selectors = body
            .replace(/@media[^{]+\{/g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter(Boolean);

        expect(selectors.length).toBeGreaterThan(120);

        for (const selector of selectors) {
            expect(selector, selector).toMatch(/^\.(nitro-card-shell\.)?battlepass-(editor-)?window( |$)|^\.battlepass-header-(brand|title)$/);
        }
    });

    it('takes every colour from the theme', () => {
        expect(body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(body).not.toMatch(/\brgba?\(/);
        expect(body).not.toMatch(/calc\(100d?v[wh]/);
        expect(rule('.battlepass-window .battlepass-node.is-reached .battlepass-node__dot')).toContain('background: var(--ui-accent);');
        expect(rule('.battlepass-window .battlepass-tier.is-claimed')).toContain('var(--ui-success)');
    });

    it('puts the season card beside the track and the tasks beside their detail', () => {
        expect(rule('.battlepass-window .battlepass-top')).toContain('grid-template-columns: 264px minmax(0, 1fr);');
        expect(rule('.battlepass-window .battlepass-bottom')).toContain('grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);');
        // Five levels a page (BATTLE_PASS_PAGE_SIZE), no gap: the rail runs unbroken from column to column.
        expect(rule('.battlepass-window .battlepass-track__columns')).toContain('grid-template-columns: repeat(5, minmax(0, 1fr));');
        expect(rule('.battlepass-window .battlepass-track__columns')).not.toContain('gap');
        expect(read('src/components/battlepass/BattlePassContentView.tsx')).toContain('export const BATTLE_PASS_PAGE_SIZE = 5;');
    });

    it('stacks to one scrolling column on narrow screens', () => {
        expect(rule('.battlepass-window .battlepass-top,\n    .battlepass-window .battlepass-bottom', narrow)).toContain('flex-direction: column;');
        expect(rule('.battlepass-window .battlepass-top,\n.battlepass-window .battlepass-bottom')).toContain('flex: 0 0 auto;');
        expect(rule('.battlepass-window .nitro-card-content-shell')).toContain('min-height: 0;');
    });

    it('frames the avatar, whose image box is wider than the card slot', () => {
        expect(rule('.battlepass-window .battlepass-season__avatar')).toContain('overflow: hidden;');
        expect(rule('.battlepass-window .battlepass-season__avatar .avatar-image')).toContain('position: absolute;');
    });
});
