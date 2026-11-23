import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The Battle Pass in the flat skin, laid out like Habbo's reward track: season
 * card and track on one sky-tinted stage, a free band and a premium band either
 * side of the rail, tasks and their detail below, the editor in a window of its
 * own. Everything is drawn with the theme variables.
 */
describe('flat battle pass', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatBattlePass.css');
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const entry = read('src/index.tsx');
    const rule = (selector: string, sheet = body) => sheet.match(new RegExp(`(?<!,)\n\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';
    const narrow = body.slice(body.indexOf('@media (max-width: 720px)'));
    const keyframes = /@keyframes\s+([\w-]+)\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g;

    it('loads after the flat primitives it builds on', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatBattlePass.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatSkin.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatForms.css'));
    });

    it('touches nothing outside its two windows', () => {
        const selectors = body
            .replace(keyframes, '')
            .replace(/@media[^{]+\{/g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter(Boolean);

        expect(selectors.length).toBeGreaterThan(120);

        for (const selector of selectors) {
            expect(selector, selector).toMatch(/^\.(nitro-card-shell\.)?battlepass-(editor-)?window( |$)|^\.battlepass-header-(brand|title)$/);
        }

        // Keyframes are global names: they carry the prefix the selectors get from the window class.
        const animations = [...body.matchAll(keyframes)].map((match) => match[1]);

        expect(animations).toEqual(['battlepass-twinkle', 'battlepass-sheen', 'battlepass-pop', 'battlepass-pulse']);
    });

    it('takes every colour from the theme', () => {
        expect(body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(body).not.toMatch(/\brgba?\(/);
        expect(body).not.toMatch(/calc\(100d?v[wh]/);
        expect(rule('.battlepass-window .battlepass-node.is-reached .battlepass-node__dot')).toContain('background: var(--ui-accent);');
        expect(rule('.battlepass-window .battlepass-tier.is-claimed')).toContain('var(--ui-success)');
        // Premium violet is mixed from two theme colours, so light and dark mode each get their own.
        expect(rule('.nitro-card-shell.battlepass-window')).toContain('--bp-premium: color-mix(in oklch, var(--ui-primary) 68%, var(--ui-danger));');
    });

    it('runs a free band and a premium band behind the rewards, each tied to the rail', () => {
        expect(rule('.battlepass-window .battlepass-track__body::before')).toContain('var(--ui-accent-soft)');
        expect(rule('.battlepass-window .battlepass-track__body.has-premium::after')).toContain('top: calc(var(--bp-band-h) + var(--bp-rail-h));');
        expect(rule('.battlepass-window .battlepass-track__body.has-premium::after')).toContain('var(--bp-premium)');
        expect(rule('.battlepass-window .battlepass-tier')).toContain('width: var(--bp-tile);');
        expect(rule('.battlepass-window .battlepass-tier::after')).toContain('top: 100%;');
        expect(rule('.battlepass-window .battlepass-tier.is-premium::after')).toContain('bottom: 100%;');
        // The node is drawn over the connectors, the empty slot keeps the column's height.
        expect(rule('.battlepass-window .battlepass-node')).toContain('z-index: 1;');
        expect(rule('.battlepass-window .battlepass-tier.is-empty')).toContain('visibility: hidden;');
    });

    it('stops every animation for who asked for less motion', () => {
        const still = body.slice(body.indexOf('@media (prefers-reduced-motion: reduce)'));
        const animated = [...body.matchAll(/\n(\.[^\n{]+) \{[^}]*\banimation: battlepass-/g)].map((match) => match[1]);

        expect(animated.length).toBeGreaterThanOrEqual(4);
        expect(still).toContain('animation: none;');

        for (const selector of animated) expect(still, selector).toContain(selector);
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
