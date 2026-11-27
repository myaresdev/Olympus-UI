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
        expect(rule('.hotelview-scene')).toContain('height: var(--hotel-view-scaled-height)');
        expect(rule('.hotelview-scene')).not.toContain('overflow');
        expect(rule('.hotelview-scene-canvas')).toContain('zoom: var(--hotel-view-scale)');
        expect(view).toContain('<div className="hotelview-scene"><div ref={sceneRef} className="hotelview-scene-canvas">');
        expect(view.indexOf('className="hotelview-edge hotelview-edge-drape"')).toBeLessThan(view.indexOf('<div className="hotelview-stage">'));
        expect(view).toContain("'--hotel-view-scale': scale,");
        expect(view).not.toContain('scenePositionFromPixels');
        expect(css).toMatch(/\.hotelview-stage,\n\s+\.hotelview-scene \{\n\s+top: var\(--hotel-view-ground-y\);/);
        expect(view).toContain("'--hotel-view-ground-y': `${stageOffset.ground}px`,");
        expect(view).toContain('ground: snapStageOffset(freeHeight, devicePixelRatio, 1)');
    });

    it('smooths the artwork and avatars on both scaled canvases', () => {
        // With an integer devicePixelRatio (large monitor, browser at 100%) the app root
        // inherits image-rendering: pixelated down to every image; the stage scale is
        // fractional, so nearest-neighbour sampling broke the scaled artwork into uneven pixels.
        expect(rule('.hotelview-scene-canvas')).toContain('image-rendering: auto');
        expect(rule('.hotelview')).toContain('image-rendering: auto');
    });

    it('scales both canvases and the Hall of Fame figures with zoom, never a scale transform', () => {
        // On a fractional devicePixelRatio Chrome composites a scaled layer with bilinear
        // filtering: the edges of the 1:1 avatar rasters came out blended.
        for (const selector of ['.hotelview-scene-canvas', '.hotelview', '.hotelview-hall-of-fame-user', '.hotelview-hall-of-fame-figure']) {
            expect(rule(selector)).not.toMatch(/transform:\s*scale/);
        }
        expect(rule('.hotelview')).toContain('zoom: var(--hotel-view-scale)');
        expect(view).toContain('<div className="hotelview-hall-of-fame-figure" style={{ zoom: hallOfFameZoom(slot.scale) }}>');
        expect(view).toContain('const hallOfFameDeviceScale = (rankScale: number) => hallOfFameZoom(rankScale) * scale * pixelRatio;');
    });

    it('fills the limiting side of the screen and centres the canvases on a device pixel', () => {
        // Rounding the scale down left bands above and below the canvas on wide screens, so
        // artwork anchored to its bottom or top edge floated off the screen edge.
        expect(view).toContain('const nextScale = Math.min(width / HOTEL_VIEW_WIDTH, height / HOTEL_VIEW_HEIGHT);');
        expect(view).not.toContain('snapStageScale');
        expect(view).toContain("'--hotel-view-offset-x': `${stageOffset.x}px`,");
        for (const selector of ['.hotelview-stage', '.hotelview-scene']) {
            expect(rule(selector)).toContain('top: var(--hotel-view-offset-y)');
            expect(rule(selector)).not.toContain('translate');
        }
        expect(rule('.hotelview-stage')).toContain('left: var(--hotel-view-offset-x)');
    });

    it('hangs the edge layers from the screen edges, not from the centred stage', () => {
        // On the centred 1172-wide canvas a layer pushed past its edge landed in the side
        // bands, whose width depends on the aspect ratio: the drape left the screen on a laptop.
        expect(rule('.hotelview-scene')).toContain('left: 0;');
        expect(rule('.hotelview-scene')).toContain('width: 100%;');
        expect(rule('.hotelview-scene-canvas')).toContain('width: var(--hotel-view-scene-width, 1172px)');
        expect(view).toContain('setSceneWidth(width / nextScale);');
        expect(view).toContain("'--hotel-view-scene-width': `${sceneWidth}px`,");
        expect(view).toContain('height: sceneDrag.height }, sceneWidth);');
    });

    it('rasterises artwork and avatars for their exact device size', () => {
        // Stage and editor scales are fractional: left to the browser the sprites came out
        // blurred (bilinear, mipmaps) or uneven (nearest neighbour).
        for (const image of ['left', 'right', 'drape']) expect(view).toContain(`{sceneImage('${image}', scene.${image}Url)}`);
        expect(view).not.toMatch(/<img src=\{resolveImageUrl\(scene\./);
        expect(view).toContain('scale={avatarScale} deviceScale={avatarDeviceScale}');
        expect(view).toContain('const avatarDeviceScale = spriteBase * sceneLayerScale(\'avatar\');');
        expect(view).toContain('deviceScale={hallOfFameDeviceScale(slot.scale)}');
        expect(view).not.toContain('zoom: percent / 100');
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
        expect(rule('.hotelview-hall-of-fame-figure')).toContain('translate: -50% 0');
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

    it('runs the day/night background on the plugin clock and edits one window at a time', () => {
        // The stage never consults the browser's wall clock: the packet time advances with performance.now().
        expect(view).toContain("setClockSync({ seconds: parser.clock.seconds, timeZone: parser.clock.timeZone, receivedAt: performance.now() });");
        expect(view).toContain('const hotelMinutes = hotelMinutesOfDay(clockSync, performance.now());');
        expect(view).toContain(': resolveScheduledBackground(scene.backgroundUrl, schedule, hotelMinutes);');
        expect(view).not.toMatch(/resolveScheduledBackground\([^)]*Date\.now/);
        // The editor shows the window being edited on the real stage and routes URL, swatches and Browse to it.
        expect(view).toContain('<fieldset className="hotelview-bg-editor hotelview-schedule-editor">');
        expect(view).toContain('<input type="time" value={editingWindow.from}');
        expect(view).toContain('<input value={targetBackground} placeholder="Image URL, or pick a colour above"');
        expect(view).toContain("if (scenePick === 'backgroundUrl') setTargetBackground(value);");
        expect(view).toContain('backgroundImage: sceneBackgroundImage(targetBackground,');
        expect(rule('.hotelview-schedule-editor__bounds')).toContain('display: flex;');
    });
});
