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

    it('composes the edge artwork on a canvas scaled like the stage, so one layout fits every screen', () => {
        // Anchored to the viewport in native pixels, the artwork drifted away from the
        // scaled widgets whenever the window or the browser zoom changed.
        expect(zIndex('.hotelview-scene')).toBeLessThan(zIndex('.hotelview-stage'));
        expect(rule('.hotelview-scene')).toContain('width: var(--hotel-view-scaled-width)');
        expect(rule('.hotelview-scene')).not.toContain('overflow');
        expect(rule('.hotelview-scene-canvas')).toContain('transform: scale(var(--hotel-view-scale))');
        expect(view).toContain('<div className="hotelview-scene"><div ref={sceneRef} className="hotelview-scene-canvas">');
        expect(view.indexOf('className="hotelview-edge hotelview-edge-drape"')).toBeLessThan(view.indexOf('<div className="hotelview-stage">'));
        expect(view).toContain("'--hotel-view-scale': scale,");
        expect(view).not.toContain('scenePositionFromPixels');
        expect(css).toMatch(/\.hotelview-stage,\n\s+\.hotelview-scene \{\n\s+top: 0;/);
    });

    it('draws the own avatar as its own layer, over the left artwork and under the stage', () => {
        const stage = zIndex('.hotelview-stage');

        // Nested in .hotelview-edge-left it moved and scaled with the artwork, and left
        // the view entirely once the artwork was dragged low enough.
        expect(view).toContain('<div className="hotelview-edge hotelview-edge-avatar" style={getScenePositionStyle(\'avatar\')}>');
        expect(view).toContain('<HotelViewAvatar figure={GetSessionDataManager().figure}');
        expect(view).not.toContain('hotelview-avatar-fallback');
        expect(view).not.toMatch(/hotelview-edge-left[^\n]*LayoutAvatarImageView/);
        expect(rule('.hotelview-edge-avatar')).not.toContain('z-index');
        expect(view.indexOf('className="hotelview-edge hotelview-edge-avatar"')).toBeGreaterThan(
            view.indexOf('className="hotelview-edge hotelview-edge-left"')
        );
        expect(zIndex('.hotelview-edge')).toBeLessThan(stage);
        expect(view).toContain("{ image: 'avatar', label: 'Your avatar' }");
        expect(view).toContain('<label>Animation<select value={editingScene.avatarAnimation}');
    });

    it('lets each Hall of Fame rank stand on its own: no title, no plinth, own layout', () => {
        expect(view).not.toContain('<h2>Hall of Fame</h2>');
        expect(view).not.toContain('Celebrating the hotel');
        expect(css).not.toMatch(/\n\.hotelview-hall-of-fame header \{/);
        expect(css).not.toMatch(/\n\.hotelview-hall-of-fame-user::before \{/);
        expect(rule('.hotelview-hall-of-fame-user')).toContain('var(--hof-scale, 1)');
        expect(zIndex('.hotelview-hall-of-fame-free')).toBe(zIndex('.hotelview-hall-of-fame'));
        expect(view).toContain('<HotelViewAvatar className="hotelview-hall-of-fame-avatar"');
        expect(view).toContain('startSceneDrag(event, `hof:${index}`)');
        expect(view).toContain('<legend>Hall of Fame avatars</legend>');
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

    it('keeps the scene editor readable: one layout fieldset and a capped, scrolling shell', () => {
        // useWindowFitZoom shrinks a card taller than the viewport; the editor caps its
        // content instead and shows the sliders of one image at a time.
        expect(view.match(/className="hotelview-layout-editor"/g)).toHaveLength(1);
        expect(view).toContain('<div className="hotelview-layout-editor__images" role="tablist">');
        expect(view).toContain("useState<HotelViewSceneLayer>('right')");
        expect(rule('.hotel-view-editor .nitro-card-content-shell')).toMatch(/max-height:\s*min\(80vh, 760px\)/);
    });
});
