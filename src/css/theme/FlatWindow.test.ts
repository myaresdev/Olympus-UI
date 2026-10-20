import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * One window sheet for the whole UI, drawn to the inventory mockup: the tokens
 * live in FlatTheme.css, FlatSkin.css applies them to every NitroCard shell and
 * its close button, and no window restates them.
 */
describe('flat window sheet', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const theme = read('src/css/theme/FlatTheme.css');
    const skin = read('src/css/theme/FlatSkin.css');
    const rule = (css: string, selector: string) => {
        // First declaration in source order, whether it opens the block or shares it.
        const from = Math.min(...[selector + ' {', selector + ',', selector + ' {'].map((s) => css.indexOf('\n' + s)).filter((i) => i >= 0));
        expect(from, selector).toBeGreaterThanOrEqual(0);
        return css.slice(from, css.indexOf('}', from));
    };

    it('declares the inventory glass as the window tokens', () => {
        expect(theme).toContain('--ui-window-glass: rgba(236, 238, 248, .82)');
        expect(theme).toContain('--ui-window-glass-end: rgba(222, 229, 245, .82)');
        expect(theme).toContain('--ui-window-ring: var(--ui-pill-ring)');
        expect(theme).toContain('--ui-window-radius: 22px');
        expect(theme).toContain('--ui-window-blur: blur(34px) saturate(1.15)');
        expect(theme).toContain('--ui-window-shadow: inset 0 1px 0 rgba(255, 255, 255, .9), 0 30px 70px rgba(16, 24, 40, .3), 0 4px 12px rgba(16, 24, 40, .1)');
        expect(theme).toContain('--ui-close-size: 32px');
        expect(theme).toContain('--nitro-card-radius: var(--ui-window-radius)');
    });

    it('paints every card shell with the window tokens', () => {
        const shell = rule(skin, '.nitro-card-shell:not(.nitro-wired)');

        expect(shell).toContain('border: 1.5px solid var(--ui-window-ring) !important');
        expect(shell).toContain('border-radius: var(--ui-window-radius)');
        expect(shell).toContain('background: var(--ui-window-fill)');
        expect(shell).toContain('backdrop-filter: var(--ui-window-blur)');
        expect(shell).toContain('box-shadow: var(--ui-window-shadow)');
        expect(shell).not.toContain('var(--ui-glass)');
        expect(rule(skin, '.nitro-card-header-shell')).toContain('border-radius: var(--ui-window-radius) var(--ui-window-radius) 0 0');
    });

    it('gives every window the inventory close button', () => {
        const close = rule(skin, '.nitro-card-header-shell .nitro-card-close-button');

        expect(close).toContain('width: var(--ui-close-size) !important');
        expect(close).toContain('height: var(--ui-close-size) !important');
        expect(close).toContain('right: 16px !important');
        expect(theme).toContain('--ui-close-fill: linear-gradient(180deg, #ff6b6b 0%, var(--ui-danger) 100%)');
        expect(theme).toContain('--ui-close-shadow: 0 6px 14px rgba(217, 45, 32, .35)');
        expect(close).toContain('background: var(--ui-close-fill) !important');
        expect(close).toContain('box-shadow: var(--ui-close-shadow) !important');
        expect(rule(skin, '.nitro-card-header-shell .nitro-card-close-button:hover')).toContain('background: var(--ui-danger-hover) !important');
        const glyph = rule(skin, '.nitro-card-header-shell .nitro-card-close-button::after');

        expect(glyph).toContain('width: 14px');
        expect(glyph).toContain('height: 2px');
        expect(glyph).toContain('background: var(--ui-text-inverse)');
    });

    it('lets no window restate the sheet or the button', () => {
        for (const file of ['src/css/theme/FlatCatalog.css', 'src/css/theme/FlatInventory.css']) {
            const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
            const closeRules = css.split('}').filter((block) => /\.nitro-card-close-button[^{]*\{/.test(block));

            expect(closeRules.length, file).toBe(1);
            expect(closeRules[0], file).not.toMatch(/width|background|box-shadow/);
            expect(css, file).not.toContain('--ui-glass-blur: ');
            expect(css, file).not.toMatch(/backdrop-filter: var\(--ui-glass-blur\)/);
        }
        const friendList = rule(read('src/css/theme/FlatInterior.css'), '.habbo-friend-list');

        expect(friendList).toContain('background: var(--ui-window-fill)');
        expect(friendList).toContain('border-radius: var(--ui-window-radius)');
    });
});
