import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A theme switch fades instead of snapping: every colour token the two token
 * layers declare is registered as a <color> and listed in the <html>
 * transition, so the gradients and glows built from it interpolate too. A
 * non-colour token registered as <color> would fall back to transparent.
 */
describe('flat theme transition', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
    const transition = strip(read('src/css/theme/FlatThemeTransition.css'));
    const layers = strip(read('src/css/theme/FlatTheme.css')) + strip(read('src/css/theme/FlatThemeModes.css'));
    const entry = read('src/index.tsx');
    const registered = [...transition.matchAll(/@property (--ui-[a-z0-9-]+) \{\s*syntax: '<color>'/g)].map((match) => match[1]);
    const transitioned = [...(transition.match(/html \{[^}]*transition:([^;]*);/)?.[1] ?? '').matchAll(/(--ui-[a-z0-9-]+) var\(/g)].map((match) => match[1]);
    const isColour = (value: string) => /^(#[0-9a-f]{3,8}|rgba?\(|color-mix\(|transparent|white|black)/i.test(value.trim());
    const values = new Map<string, string[]>();

    for (const match of layers.matchAll(/(--ui-[a-z0-9-]+):\s*([^;]+);/g)) values.set(match[1], [...(values.get(match[1]) ?? []), match[2]]);

    it('loads right after the colour modes', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatThemeTransition.css')).toBe(stylesheets.indexOf('./css/theme/FlatThemeModes.css') + 1);
    });

    it('registers only tokens whose every value is a colour, and transitions each of them', () => {
        expect(registered.length).toBeGreaterThan(30);
        expect([...registered].sort()).toEqual([...transitioned].sort());

        for (const token of registered) {
            const declared = values.get(token);

            expect(declared, token).toBeDefined();
            for (const value of declared) expect(isColour(value) || value.startsWith('var(--ui-'), `${token}: ${value}`).toBe(true);
        }
    });

    it('covers every plain colour the dark base overrides', () => {
        const dark = layers.match(/html\[data-ui-base='dark'\] \{([^}]*)\}/)?.[1] ?? '';

        for (const match of dark.matchAll(/(--ui-[a-z0-9-]+):\s*([^;]+);/g)) {
            if (isColour(match[2])) expect(registered, match[1]).toContain(match[1]);
        }
    });
});
