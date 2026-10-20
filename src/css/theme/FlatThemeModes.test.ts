import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The colour modes only re-declare tokens that FlatTheme.css already owns:
 * a new token here would have no consumer, a missing dark override would
 * leave a light surface in the dark interface.
 */
describe('flat theme modes', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
    const modes = strip(read('src/css/theme/FlatThemeModes.css'));
    const tokens = strip(read('src/css/theme/FlatTheme.css'));
    const entry = read('src/index.tsx');
    const declared = new Set([...tokens.matchAll(/(--ui-[a-z0-9-]+):/g)].map((match) => match[1]));
    const blocks = [...modes.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({
        selector: match[1].trim(),
        tokens: [...match[2].matchAll(/(--ui-[a-z0-9-]+):/g)].map((inner) => inner[1])
    }));
    const block = (selector: string) => blocks.find((candidate) => candidate.selector === selector);

    it('loads right after the token layer', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatThemeModes.css')).toBe(stylesheets.indexOf('./css/theme/FlatTheme.css') + 1);
    });

    it('only overrides tokens that FlatTheme.css declares', () => {
        const overridden = blocks.flatMap((candidate) => candidate.tokens);

        expect(overridden.length).toBeGreaterThan(20);
        for (const token of overridden) expect(declared.has(token), token).toBe(true);
    });

    it('flips every surface, text and glass token in the dark base', () => {
        const dark = block("html[data-ui-base='dark']");

        for (const token of [
            '--ui-surface',
            '--ui-glass',
            '--ui-border',
            '--ui-text',
            '--ui-text-muted',
            '--ui-window-glass',
            '--ui-window-glass-end',
            '--ui-pane',
            '--ui-pill-fill'
        ]) {
            expect(dark?.tokens, token).toContain(token);
        }
        expect(modes).toContain('color-scheme: dark');
    });

    it('drives the custom mode from --ui-custom alone, on both bases', () => {
        const custom = block("html[data-ui-theme='custom']");

        expect(custom?.tokens).toContain('--ui-accent');
        expect(custom?.tokens).toContain('--ui-primary');
        expect(custom?.tokens).toContain('--ui-accent-text');
        expect(block("html[data-ui-theme='custom'][data-ui-base='light']")?.tokens).toContain('--ui-window-glass');
        expect(block("html[data-ui-theme='custom'][data-ui-base='dark']")?.tokens).toContain('--ui-window-glass');
        expect(modes.match(/var\(--ui-custom\)/g).length).toBeGreaterThan(20);
    });
});
