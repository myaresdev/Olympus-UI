import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The Builders Tool window takes over the build controls that used to unfold
 * inside the furniture infostand. It reuses the room info chrome (brand header,
 * chip groups, pill keys) and the dock's helmet icon opens it instead of the
 * catalog, which already has its own window.
 */
describe('flat builders tool', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatBuildersTool.css');
    const entry = read('src/index.tsx');
    const main = read('src/components/MainView.tsx');
    const toolbar = read('src/components/toolbar/ToolbarView.tsx');
    const mobileItems = read('src/components/toolbar/mobile/mobileSheetItems.ts');
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the flat theme and is mounted once in the main view', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatBuildersTool.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(main).toContain("import { BuildersToolView } from './builders-tool/BuildersToolView'");
        expect(main.match(/<BuildersToolView \/>/g)).toHaveLength(1);
    });

    it('opens from the helmet icon instead of the catalog', () => {
        expect(toolbar).not.toContain('catalog/toggle/builder');
        expect(mobileItems).not.toContain('catalog/toggle/builder');
        expect(toolbar).toContain("CreateLinkEvent('builders-tool/toggle')");
        expect(mobileItems).toContain("actions.link('builders-tool/toggle')");
    });

    it('touches nothing outside the builders tool window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.filter((selector) => !selector.startsWith('.nitro-builders-tool'))).toEqual([]);
    });

    it('draws the room info chrome: brand header, chip groups and pill keys', () => {
        expect(rule('.nitro-builders-tool')).toContain('width: 340px');
        expect(rule('.nitro-builders-tool')).toContain('--builders-header-h: 72px');
        expect(rule('.nitro-builders-tool .nitro-card-header-shell')).toContain('min-height: var(--builders-header-h) !important');
        expect(rule('.nitro-builders-tool .nitro-card-header-shell .nitro-card-title:empty')).toContain('display: none');
        expect(rule('.nitro-builders-tool .nitro-builders-tool__content')).toContain('background: transparent !important');
        expect(rule('.nitro-builders-tool__key')).toContain('background: var(--ui-pill-fill)');
        expect(rule('.nitro-builders-tool__key:hover')).toContain('background: var(--ui-pill-active-fill)');
        expect(rule('.nitro-builders-tool__hint,\n.nitro-builders-tool__note')).toContain('color: var(--ui-text-muted)');
    });

    it('lays the move keys as a 3x3 pad: straight arrows on the cross, turned arrows on the corners', () => {
        expect(rule('.nitro-builders-tool__dpad')).toContain("grid-template-areas: 'nw n ne' 'w c e' 'sw s se'");
        expect(css).not.toMatch(/__key--[nesw] svg \{ transform: rotate/);
        expect(css).toContain('.nitro-builders-tool__key--nw svg { transform: rotate(-45deg); }');
        expect(css).toContain('.nitro-builders-tool__key--se svg { transform: rotate(135deg); }');
    });
});
