import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The navigator gets the inventory's chrome: a brand block in the header, pill
 * tabs with an icon each, a pill filter row, a sidebar card on the left and
 * section cards with a three-column tile grid on the right. Every rule is scoped
 * under .nitro-navigator-window; the old AIR sheet keeps only the info bubble
 * and the room link field. The room creator is a flat ui-flat form as well.
 */
describe('flat navigator chrome', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatNavigator.css');
    const airCss = read('src/css/navigator/NavigatorView.css');
    const entry = read('src/index.tsx');
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the inventory layer', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatNavigator.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatInventory.css'));
        expect(stylesheets.indexOf('./css/theme/FlatNavigator.css')).toBeGreaterThan(stylesheets.indexOf('./css/navigator/NavigatorView.css'));
    });

    it('touches no window other than the navigator', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.filter((selector) => !selector.includes('nitro-navigator'))).toEqual([]);
    });

    it('draws the header and tabs to the inventory density', () => {
        expect(rule('.nitro-card-shell.nitro-navigator-window')).toContain('--navigator-header-h: 76px');
        expect(rule('.nitro-card-shell.nitro-navigator-window')).toContain('--navigator-tab-h: 34px');
        expect(rule('.nitro-card-shell.nitro-navigator-window')).toContain('--navigator-control-h: 38px');
        expect(rule('.nitro-card-shell.nitro-navigator-window')).toContain('--navigator-sidebar-w: 168px');
        expect(rule('.nitro-navigator-header-title')).toContain('font-size: 22px');
        expect(rule('.nitro-navigator-window .nitro-navigator-tabs-shell .nitro-card-tab-item')).toContain('border-radius: var(--ui-radius-pill)');
        expect(rule('.nitro-navigator-window .nitro-navigator-tabs-shell .nitro-card-tab-item')).toContain('background: var(--navigator-control)');
        expect(css).toContain('.nitro-navigator-window .nitro-navigator-tabs-shell .nitro-card-tab-item.nitro-card-tab-item-active');
        expect(rule('.nitro-navigator-window .nitro-navigator-tabs-shell .nitro-card-tab-item:not(.nitro-card-tab-item-active):not(.active) .nitro-navigator-tab-label')).toContain('max-width: 0');
        expect(rule('.nitro-navigator-window .nitro-navigator-tabs-shell .nitro-card-tab-item')).toContain('flex-grow var(--navigator-tab-motion)');
        expect(rule('.nitro-navigator-window .nitro-navigator-tab-label')).toContain('max-width var(--navigator-tab-motion)');
        expect(rule('.nitro-navigator-window .nitro-card-header-shell .nitro-card-close-button')).toContain('top: 16px !important');
    });

    it('lays the stage out as a sidebar card beside a scrolling results column', () => {
        expect(rule('.nitro-navigator-window .nitro-navigator-stage')).toContain('grid-template-columns: var(--navigator-sidebar-w) minmax(0, 1fr)');
        expect(rule('.nitro-navigator-window .nitro-navigator-sidebar')).toContain('border-radius: var(--navigator-radius-card)');
        expect(rule('.nitro-navigator-window .nitro-navigator-sidebar')).toContain('overflow: hidden');
        expect(rule('.nitro-navigator-window .nitro-navigator-sidebar-scroll')).toContain('overflow-y: auto');
        expect(rule('.nitro-navigator-window .nitro-navigator-sidebar-item.is-active')).toContain('background-image: var(--ui-pill-active-fill)');
        expect(rule('.nitro-navigator-window .nitro-navigator-results')).toContain('overflow-y: auto');
        expect(rule('.nitro-navigator-window .nitro-navigator-tiles')).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
        expect(rule('.nitro-navigator-window .nitro-navigator-tile-thumb')).toContain('width: 100% !important');
        expect(rule('.nitro-navigator-window .nitro-navigator-tile-thumb')).toContain('default-room.png');
        expect(rule('.nitro-navigator-window .nitro-navigator-actions')).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
    });

    it('keeps the logo at an integer 2x and resamples the room shot on a canvas', () => {
        expect(rule('.nitro-navigator-header-icon img.nitro-navigator-header-logo')).toContain('width: 88px');
        expect(rule('.nitro-navigator-header-icon img.nitro-navigator-header-logo')).toContain('height: 60px');
        expect(rule('.nitro-navigator-header-icon img.nitro-navigator-header-logo')).toContain('image-rendering: pixelated');

        expect(css).toContain('.nitro-navigator-window .nitro-navigator-tile-thumb canvas {');
        expect(read('src/components/navigator/views/search/NavigatorSearchResultItemView.tsx')).toContain('roomId={roomData.roomId} smooth={true}');
    });

    it('leaves the AIR sheet with only the info bubble and the link field', () => {
        expect(airCss).toContain('.nitro-navigator-air__room-bubble {');
        expect(airCss).not.toContain('.nitro-room-creator-air');
        expect(airCss).toContain('.nitro-navigator-air__link-field {');
        expect(airCss).not.toContain('.nitro-navigator-air {');
        expect(airCss).not.toContain('.nitro-navigator-air__tile {');
        expect(airCss).not.toContain('.nitro-navigator-air__action {');
        expect(airCss).not.toContain('.nitro-navigator-air__skin {');
        expect(airCss).not.toContain('frame-ubuntu-3.png');
    });

    it('draws the room creator as a flat two-column form that stacks on phones', () => {
        const creator = read('src/components/navigator/views/NavigatorRoomCreatorView.tsx');

        expect(creator).toContain('className="nitro-navigator-creator ui-flat ui-flat--brand ui-flat--forms');
        expect(creator).not.toContain('nitro-room-creator-air');
        expect(creator).not.toContain('DraggableWindow');
        expect(rule('.nitro-navigator-creator__columns')).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)');
        expect(css).toContain('@media (max-width: 640px) {\n    .nitro-navigator-creator__columns {\n        grid-template-columns: minmax(0, 1fr);');
    });
});
