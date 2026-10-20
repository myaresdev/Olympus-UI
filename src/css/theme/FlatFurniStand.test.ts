import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The furniture infostand becomes one short glass card: sprite stage to the
 * left, name, description and chips to the right, action pills underneath.
 * The wrap is capped to the viewport and the body scrolls, so the card never
 * covers the dock or the chat bar on a laptop. The build tools live in the
 * Builders Tool window now, so no build controls remain here.
 */
describe('flat furniture infostand', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatFurniStand.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/room/widgets/avatar-info/infostand/InfoStandWidgetFurniView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the flat theme and the user infostand sheet', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatFurniStand.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatInfoStand.css'));
        expect(stylesheets.indexOf('./css/theme/FlatFurniStand.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
    });

    it('touches nothing outside the furniture stand', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.filter((selector) => !selector.startsWith('.nitro-furni-stand'))).toEqual([]);
    });

    it('draws a compact two-column glass card that shares the user stand surfaces', () => {
        expect(rule('.nitro-furni-stand-wrap')).toContain('--furni-stand-w: 300px');
        expect(rule('.nitro-furni-stand-wrap')).toContain('--furni-stand-stage: 96px');
        expect(rule('.nitro-furni-stand')).toContain('grid-template-columns: var(--furni-stand-stage) minmax(0, 1fr)');
        expect(rule('.nitro-furni-stand')).toContain('background-image: var(--ui-window-fill)');
        expect(rule('.nitro-furni-stand')).toContain('backdrop-filter: var(--ui-window-blur)');
        expect(rule('.nitro-furni-stand__stage')).toContain('var(--ui-stage-fill)');
        expect(rule('.nitro-furni-stand__close')).toContain('background: var(--furni-stand-danger-fill)');
        expect(rule('.nitro-furni-stand:not(:has(.nitro-furni-stand__stage))')).toContain('grid-template-columns: minmax(0, 1fr)');
    });

    it('never grows past the viewport: the wrap is capped and the body scrolls', () => {
        expect(rule('.nitro-furni-stand-wrap')).toContain('max-height: calc(100vh - 150px)');
        expect(rule('.nitro-furni-stand')).toContain('min-height: 0');
        expect(rule('.nitro-furni-stand__body')).toContain('overflow-y: auto');
        expect(rule('.nitro-furni-stand__body')).toContain('min-height: 0');
        expect(rule('.nitro-furni-stand__desc')).toContain('-webkit-line-clamp: 2');
    });

    it('renders the new markup without the build controls', () => {
        expect(view).toContain('className="nitro-furni-stand-wrap"');
        expect(view).toContain('nitro-furni-stand__stage');
        expect(view).toContain('nitro-furni-stand__chips');
        expect(view).toContain('nitro-furni-stand__actions');
        expect(view).not.toContain('Buildtools');
        expect(view).not.toContain('Edit Furni');
        expect(view).not.toContain('furni-editor/show');
        expect(view).not.toContain('UpdateFurniturePositionComposer');
        expect(view).not.toContain('FaCrosshairs');
        expect(view).not.toContain('Sprite');
        expect(view).not.toContain('furni.location.enabled');
        expect(view).not.toContain('bg-[rgba(28,28,32,.95)]');
        expect(view).not.toContain('max-w-[190px]');
    });
});
