import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The context menus that are not a bezel (furniture, rentable bot, use product,
 * floor item menus) drop the AIR speech bubble for a small flat card painted with
 * the theme tokens. Scoped under .flat-menu so the bezel and the pills keep their sheets.
 */
describe('flat context menu', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatContextMenu.css');
    const entry = read('src/index.tsx');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n\\n|\\*/\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the theme tokens and the AIR sheet it overrides', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatContextMenu.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/room/RoomWidgets.css'));
    });

    it('touches only .flat-menu', () => {
        const selectors = (css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+(?=\{)/g) ?? []).flatMap((group) => group.split(',').map((selector) => selector.trim()));

        expect(selectors.length).toBeGreaterThan(0);
        for (const selector of selectors) expect(selector).toMatch(/^\.nitro-context-menu\.flat-menu/);
    });

    it('paints the card and its rows with the theme tokens, no AIR colours or text shadow left', () => {
        expect(rule('.nitro-context-menu.flat-menu')).toContain('border: 1px solid var(--ui-border)');
        expect(rule('.nitro-context-menu.flat-menu')).toContain('border-radius: var(--ui-radius-md)');
        expect(rule('.nitro-context-menu.flat-menu')).toContain('background: var(--ui-surface)');
        expect(rule('.nitro-context-menu.flat-menu')).toContain('font-family: var(--ui-font)');
        expect(rule('.nitro-context-menu.flat-menu')).toContain('text-shadow: none');
        expect(rule('.nitro-context-menu.flat-menu .nitro-context-menu-header')).toContain('border-bottom: 1px solid var(--ui-border)');
        expect(rule('.nitro-context-menu.flat-menu .nitro-context-menu-item')).toContain('border-radius: var(--ui-radius-sm)');
        expect(rule('.nitro-context-menu.flat-menu .nitro-context-menu-item:hover')).toContain('background: var(--ui-pill-fill)');
        expect(rule('.nitro-context-menu.flat-menu .nitro-context-menu-footer')).toContain('color: var(--ui-text-muted)');
        expect(css).not.toMatch(/#[0-9a-f]{6}\b/i);
    });

    it('dresses every remaining AIR menu', () => {
        for (const view of [
            'src/components/room/widgets/avatar-info/menu/AvatarInfoWidgetFurniView.tsx',
            'src/components/room/widgets/avatar-info/menu/AvatarInfoWidgetRentableBotView.tsx',
            'src/components/room/widgets/avatar-info/AvatarInfoUseProductView.tsx',
            'src/components/room/widgets/furniture/context-menu/FurnitureContextMenuView.tsx',
        ]) {
            expect(read(view)).toContain("classNames={['flat-menu']}");
        }
    });
});
