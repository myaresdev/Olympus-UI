import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The hotel view stacks three layers in one container: the edge artwork (hotel
 * building, right image, drape), the scaled stage with the text widgets and the
 * Hall of Fame, and the admin editors. The artwork must sit under the stage or
 * it hides the widgets, and the editors are ordinary flat windows (draggable,
 * portalled out of the scaled stage) rather than forms drawn inside it.
 */
describe('hotel view layers', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/hotelview/HotelView.css');
    const view = read('src/components/hotel-view/HotelView.tsx');
    const small = read('src/css/theme/FlatSmallWindows.css');
    const rule = (selector: string) => css.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';
    const zIndex = (selector: string) => Number(rule(selector).match(/z-index:\s*(\d+)/)?.[1] ?? Number.NaN);

    it('draws the edge artwork and drape under the stage', () => {
        const stage = zIndex('.hotelview-stage');

        expect(stage).toBeGreaterThan(0);
        expect(zIndex('.hotelview-edge')).toBeLessThan(stage);
        expect(zIndex('.hotelview-edge-drape')).toBeLessThan(stage);
        expect(rule('.hotelview-edge-left')).not.toContain('z-index');
    });

    it('opens the slot and scene editors as flat draggable cards', () => {
        expect(view).toContain('uniqueKey="hotel-view-slot-editor"');
        expect(view).toContain('uniqueKey="hotel-view-scene-editor"');
        expect(view).toContain('uniqueKey="hotel-view-goal-editor"');
        expect(view.match(/className="hotel-view-editor ui-flat ui-flat--forms/g)).toHaveLength(3);
        expect(view).not.toContain('className="hotelview-editor"');
        expect(view).not.toContain('<header>Edit');
        expect(css).not.toMatch(/\n\.hotelview-editor \{/);
        expect(css).not.toMatch(/\n\.hotelview-editor (header|footer|label|input)/);
        expect(small).toContain('.hotel-view-editor__form {');
    });
});
