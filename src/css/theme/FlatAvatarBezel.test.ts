import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The own-avatar action menu becomes a bezel: one solid white band of ring segments
 * over the head and the name pill floating above its apex, which names the hovered
 * item. The file only paints geometry computed in
 * AvatarBezelMenu.tsx, with the theme tokens the friends dock and the
 * infostand already use, and every rule is scoped under bezel-* so the other
 * context menus keep their AIR sheet.
 */
describe('flat avatar bezel', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatAvatarBezel.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/room/widgets/avatar-info/menu/AvatarInfoWidgetOwnAvatarView.tsx');
    const icons = read('src/components/room/widgets/avatar-info/menu/AvatarBezelIcons.tsx');
    /* The sign items moved out of the view into the hook that builds the menu. */
    const ownMenu = read('src/components/room/widgets/avatar-info/menu/useAvatarOwnMenu.ts');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n\\n|\\*/\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');

    it('loads after the theme tokens and the infostand sheet', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatAvatarBezel.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatInfoStand.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/room/RoomWidgets.css'));
    });

    it('touches nothing outside the bezel', () => {
        const selectors = body
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.length).toBeGreaterThan(20);
        expect(selectors.filter((selector) => !selector.includes('bezel'))).toEqual([]);
    });

    it('undresses the AIR bubble on the wrapper and lets the room take the pointer between the drawn parts', () => {
        expect(rule('.nitro-context-menu.bezel-menu')).toContain('width: 280px');
        expect(rule('.nitro-context-menu.bezel-menu')).toContain('overflow: visible');
        expect(rule('.nitro-context-menu.bezel-menu')).toContain('background: transparent');
        expect(rule('.nitro-context-menu.bezel-menu')).toContain('box-shadow: none');
        expect(rule('.nitro-context-menu.bezel-menu')).toContain('text-shadow: none');
        expect(rule('.nitro-context-menu.bezel-menu')).toContain('pointer-events: none');
        expect(rule('.bezel-seg')).toContain('pointer-events: auto');
        expect(view).toContain("classNames={['bezel-menu']}");
        expect(view).not.toContain('nitro-avatar-action-menu');
        expect(view).not.toContain('air-avatar-menu');
    });

    it('paints the band solid white with the theme tokens only: surface fill, hairline rim, one shadow, no glass', () => {
        expect(rule('.bezel-band__fill')).toContain('fill: var(--ui-surface)');
        expect(css).not.toContain('bezel-glass');
        expect(css).not.toContain('backdrop-filter');
        expect(css).not.toContain('--ui-glass');
        expect(rule('.bezel-band__rim')).toContain('stroke: var(--ui-border)');
        expect(rule('.bezel-band__rim')).toContain('stroke-linejoin: round');
        expect(rule('.bezel-tail__fill')).toContain('fill: var(--ui-surface)');
        expect(rule('.bezel-tail__rim')).toContain('stroke: var(--ui-border)');
        expect(rule('.bezel-tail__rim')).toContain('fill: none');
        expect(css).not.toContain('bezel-tick');
        expect(rule('.bezel-band')).toContain('filter: drop-shadow(0 8px 24px rgba(16, 24, 40, .14))');
        expect(body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(body).not.toContain('gradient(');
        expect(body.match(/drop-shadow\(/g)).toHaveLength(1);
    });

    it('paints the hovered segment like the active pill: the accent gradient stops and a white inset ring', () => {
        expect(rule('.bezel-active-fill__top')).toContain('stop-color: var(--ui-accent-light)');
        expect(rule('.bezel-active-fill__bottom')).toContain('stop-color: var(--ui-accent)');
        expect(rule('.bezel-seg__edge')).toContain('stroke: var(--ui-text-inverse)');
        expect(rule('.bezel-seg__edge')).toContain('stroke-width: 4');
        expect(rule('.bezel-seg__edge')).toContain('opacity: 0');
        expect(rule('.bezel-seg.is-active .bezel-seg__edge')).toContain('opacity: 1');
        expect(rule('.bezel-seg.is-active')).toContain('color: var(--ui-accent-text)');
        expect(body).not.toContain('color-mix');
        expect(rule('.bezel-seg.is-disabled,\n.bezel-seg.is-locked')).toContain('opacity: .4');
        expect(rule('.bezel-seg.is-disabled')).toContain('pointer-events: none');
        expect(rule('.bezel-seg--back .bezel-seg__fill')).toContain('fill: var(--ui-text)');
        expect(rule('.bezel-seg--back')).toContain('color: var(--ui-text-inverse)');
        expect(rule('.bezel-seg__fill')).toContain('transition: fill .12s ease');
        expect(body).not.toMatch(/transition:[^;]*(transform|box-shadow)/);
    });

    it('paints the stop-decorating button as the crown pill, with the sheet undressed', () => {
        const decorateView = read('src/components/room/widgets/avatar-info/menu/AvatarInfoWidgetDecorateView.tsx');

        expect(decorateView).toContain("classNames={['bezel-decorate']}");
        expect(decorateView).toContain('<button type="button" className="bezel-decorate__pill"');
        expect(decorateView).not.toContain('ContextMenuListItemView');
        expect(rule('.nitro-context-menu.bezel-decorate')).toContain('background: transparent');
        expect(rule('.nitro-context-menu.bezel-decorate')).toContain('width: max-content');
        for (const declaration of ['height: 32px', 'border-radius: var(--ui-radius-pill)', 'background: var(--ui-pill-fill)', 'box-shadow: var(--ui-pill-glow), var(--ui-pill-lift)', 'font-size: 13px', 'font-weight: 600']) {
            expect(rule('.bezel-decorate__pill')).toContain(declaration);
        }
        expect(rule('.bezel-decorate__pill:hover')).toContain('background: var(--ui-pill-fill-hover)');
    });

    it('draws the crown as the friends dock pill, the name in the accent pill, and no second pill', () => {
        const pill = rule('.bezel-crown');

        expect(pill).toContain('border-radius: var(--ui-radius-pill)');
        expect(pill).toContain('background: var(--ui-pill-fill)');
        expect(pill).toContain('box-shadow: var(--ui-pill-glow), var(--ui-pill-lift)');
        expect(pill).toContain('font-weight: 600');
        expect(rule('.bezel-crown')).toContain('height: 32px');
        expect(rule('.bezel-crown')).toContain('font-size: 13px');
        expect(rule('.bezel-crown')).toContain('transform: translate(-50%, -100%)');
        expect(rule('.bezel-crown--name')).toContain('background: var(--ui-accent)');
        expect(rule('.bezel-crown--name')).toContain('background-image: var(--ui-pill-active-fill)');
        expect(rule('.bezel-crown--name')).toContain('box-shadow: var(--ui-pill-active-glow)');
        expect(rule('.bezel-crown--name')).toContain('color: var(--ui-accent-text)');
        expect(css).not.toContain('bezel-label');
        expect(body).not.toContain('display: none');
    });

    it('draws the signs as segments with the AIR sprites at native size, no grid left in the sheet', () => {
        expect(body).not.toContain('grid');
        expect(css).not.toContain('bezel-sign');
        expect(view).not.toContain('bezel-sign');
        expect(rule('.bezel')).toContain('height: 154px');

        for (const sign of ['heart', 'skull', 'exclamation', 'smile', 'soccer', 'yellow', 'red'])
        {
            expect(icons).toContain(`avatar-menu/air/sign-${sign}.png`);
            expect(ownMenu).toContain(`'sign-${sign}'`);
        }

        expect(icons).toContain("imageRendering: 'pixelated'");
    });
});
