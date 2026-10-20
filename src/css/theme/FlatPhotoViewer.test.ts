import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The wall-photo viewer keeps the shared flat card and lays its content out
 * as the phone does: the picture centred with the windows' white ring, a
 * milky chip for owner and date, the paging arrows as the same pills.
 */
describe('flat photo viewer', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatPhotoViewer.css');
    const view = read('src/components/camera/views/CameraWidgetShowPhotoView.tsx');
    const widgets = read('src/css/widgets/FurnitureWidgets.css');
    const entry = read('src/index.tsx');
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n) *${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the theme tokens and the widget sheet whose sizing it replaces', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatPhotoViewer.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/widgets/FurnitureWidgets.css'));
        expect(widgets).not.toContain('.picture-preview');
    });

    it('touches only the viewer card and its own blocks', () => {
        const selectors = body
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.length).toBeGreaterThan(0);
        expect(selectors.filter((selector) => !/^\.nitro-(external-image-widget|photo-viewer)/.test(selector))).toEqual([]);
    });

    it('centres the picture in a card sized from the same token, with the windows ring', () => {
        expect(rule('.nitro-external-image-widget')).toContain('width: calc(var(--photo-viewer-size) + 40px)');
        expect(rule('.nitro-photo-viewer')).toContain('align-items: center');

        const photo = rule('.nitro-photo-viewer__photo');

        expect(photo).toContain('width: var(--photo-viewer-size)');
        expect(photo).toContain('aspect-ratio: 1');
        expect(photo).toContain('center / cover no-repeat');
        expect(photo).toContain('inset 0 0 0 1.5px var(--ui-window-ring)');
        expect(photo).not.toContain('border:');
    });

    it('paints the chip and the arrows as the theme pills', () => {
        for (const selector of ['.nitro-photo-viewer__chip', '.nitro-photo-viewer__nav']) {
            const pill = rule(selector);

            expect(pill).toContain('border-radius: var(--ui-radius-pill)');
            expect(pill).toContain('background: var(--ui-pill-fill)');
            expect(pill).toContain('box-shadow: var(--ui-pill-glow), var(--ui-pill-lift)');
        }

        expect(rule('.nitro-photo-viewer__nav:active')).toContain('var(--ui-pill-active-fill)');
        expect(rule('.nitro-photo-viewer__date')).toContain('var(--ui-text-muted)');
    });

    it('moves the report flag out from behind the close button, as a third pill', () => {
        const flag = rule('.nitro-external-image-widget .nitro-card-header-report-camera');

        expect(flag).toContain('right: calc(16px + var(--ui-close-size) + 8px)');
        expect(flag).toContain('width: var(--ui-close-size)');
        expect(flag).toContain('background: var(--ui-pill-fill)');
        expect(flag).toContain('color: var(--ui-text-muted)');
    });

    it('renders real buttons with the leaderboard arrow labels, and no legacy classes', () => {
        expect(view).toContain('className="nitro-photo-viewer__nav"');
        expect(view).toContain("LocalizeText('badge_leaderboard.previous')");
        expect(view).toContain("LocalizeText('badge_leaderboard.next')");
        expect(view).toContain('<CameraPhoneIcons.Chevron />');
        expect(view).not.toContain('picture-preview');
        expect(view).not.toContain('border-black');
    });
});
