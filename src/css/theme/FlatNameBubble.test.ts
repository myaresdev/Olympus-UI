import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Hovering an avatar shows its name in the same accent pill the bezel wears as
 * its crown once that avatar is clicked, so the two states read as one object.
 * The sheet only restyles the AIR speech bubble; ContextMenuView keeps
 * positioning and fading it.
 */
describe('flat name bubble', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatNameBubble.css');
    const bezel = read('src/css/theme/FlatAvatarBezel.css');
    const entry = read('src/index.tsx');
    const declarations = (sheet: string, selector: string) =>
        (sheet.match(new RegExp(`(?:^|\\n\\n|\\*/\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '')
            .split(';')
            .map((declaration) => declaration.trim())
            .filter(Boolean);
    const bubble = declarations(css, '.nitro-context-menu.name-only');
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');

    it('loads after the AIR room widgets and the bezel it mirrors', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatNameBubble.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/room/RoomWidgets.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatAvatarBezel.css'));
    });

    it('touches only the name bubble', () => {
        const selectors = body
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.length).toBeGreaterThan(0);
        expect(selectors.filter((selector) => !selector.startsWith('.nitro-context-menu.name-only'))).toEqual([]);
    });

    it('is the crown of the bezel: same box, same tokens, same type', () => {
        const crown = [...declarations(bezel, '.bezel-crown'), ...declarations(bezel, '.bezel-crown--name')];
        const shared = [
            'height: 32px',
            'padding: 0 16px',
            'gap: 6px',
            'border-radius: var(--ui-radius-pill)',
            'background: var(--ui-accent)',
            'background-image: var(--ui-pill-active-fill)',
            'box-shadow: var(--ui-pill-active-glow)',
            'color: var(--ui-accent-text)',
            'font-family: var(--ui-font)',
            'font-size: 13px',
            'font-weight: 700',
            'line-height: 1',
            'white-space: nowrap'
        ];

        for (const declaration of shared)
        {
            expect(bubble).toContain(declaration);
            expect(crown).toContain(declaration);
        }
    });

    it('undresses the AIR speech bubble: no border, no tail, no text shadow, no fixed width', () => {
        expect(bubble).toContain('border: 0');
        expect(bubble).toContain('width: auto');
        expect(bubble).toContain('min-width: 0');
        expect(bubble).toContain('text-shadow: none');
        expect(declarations(css, '.nitro-context-menu.name-only .text-shadow')).toContain('text-shadow: none');
        expect(declarations(css, '.nitro-context-menu.name-only::after')).toEqual(['content: none']);
        expect(body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(body).not.toContain('position:');
        expect(body).not.toContain('transform:');
    });
});
