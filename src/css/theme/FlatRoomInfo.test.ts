import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The room info popup takes the navigator's glass window: brand header, name
 * beside the thumbnail at an even 2x with the yellow "take a photo" pill
 * under it, then link chips and room actions as pills two abreast.
 */
describe('flat room info', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatRoomInfo.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/navigator/views/NavigatorRoomInfoView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';
    const touch = css.slice(css.indexOf('@media (pointer: coarse), (hover: none)'));
    const touchRule = (selector: string) => touch.match(new RegExp(`\\n    ${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the AIR sheet and loads after the navigator theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets).not.toContain('./css/room/NavigatorRoomInfo.css');
        expect(stylesheets.indexOf('./css/theme/FlatRoomInfo.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatNavigator.css'));
    });

    it('touches nothing outside the room info window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .map((block) => block.split('{')[0].trim())
            .filter((selector) => selector && !selector.startsWith('@'))
            .flatMap((selector) => selector.split(',').map((part) => part.trim()));

        expect(selectors.length).toBeGreaterThan(30);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-(card-shell\.nitro-)?room-(info|thumbnail-camera)/);
    });

    it('opens the thumbnail camera as a glass card framing the room at the size the picture is shown', () => {
        const camera = read('src/common/layout/LayoutMiniCameraView.tsx');

        expect(camera).toContain('export const ROOM_THUMBNAIL_SIZE = 220;');
        expect(camera).toContain('blitRoomCanvasToViewfinder(elementRef.current, ROOM_THUMBNAIL_SIZE, ROOM_THUMBNAIL_SIZE)');
        expect(camera).toContain('getViewfinderRoomFrame(elementRef.current, ROOM_THUMBNAIL_SIZE, ROOM_THUMBNAIL_SIZE)');
        expect(camera).not.toContain('thumbnail-camera-spritesheet');
        expect(camera).toContain('className="nitro-room-thumbnail-camera__button nitro-room-thumbnail-camera__button--save"');
        expect(rule('.nitro-room-thumbnail-camera .nitro-room-thumbnail-camera__viewfinder')).toContain('width: 220px');
        expect(rule('.nitro-room-thumbnail-camera')).toContain('background: var(--ui-window-fill)');
        expect(rule('.nitro-room-thumbnail-camera__button--save')).toContain('background-image: var(--ui-pill-active-fill)');
        expect(camera).toContain('className="nitro-room-thumbnail-camera__guide"');
        expect(rule('.nitro-room-thumbnail-camera__guide')).toContain('width: 220px');
        expect(rule('.nitro-room-thumbnail-camera__guide')).toContain('height: 138px');
        expect(rule('.nitro-room-thumbnail-camera__frame')).toContain('position: relative');
    });

    it('opens as a 500px window with the navigator brand header', () => {
        expect(view).toContain('className="nitro-room-info min-w-0 w-[500px]"');
        expect(view).toContain('<NitroCardHeaderView headerText="" onCloseClick');
        expect(view).toContain('className="nitro-room-info__brand-title"');
        expect(view).toContain("from '../../../assets/images/toolbar/icons/rooms.png'");
        expect(rule('.nitro-card-shell.nitro-room-info')).toContain('--room-info-header-h: 76px');
        expect(rule('.nitro-room-info .nitro-card-header-shell')).toContain('min-height: var(--room-info-header-h) !important');
        expect(rule('.nitro-room-info__brand-icon img')).toContain('image-rendering: pixelated');
        expect(rule('.nitro-room-info__brand-icon img')).toContain('width: 88px');
        expect(rule('.nitro-room-info__brand-icon img')).toContain('height: 60px');
    });

    it('draws the thumbnail at an even 2x and the camera as the accent pill under it', () => {
        expect(rule('.nitro-card-shell.nitro-room-info')).toContain('--room-info-thumb: 220px');
        expect(rule('.nitro-room-info .nitro-room-info__thumbnail')).toContain('width: var(--room-info-thumb) !important');
        expect(rule('.nitro-room-info .nitro-room-info__thumbnail')).toContain('image-rendering: pixelated');
        expect(rule('.nitro-room-info__camera')).toContain('width: 100%');
        expect(rule('.nitro-room-info__camera')).toContain('background-image: var(--ui-pill-active-fill)');
        expect(view).toContain('className="nitro-room-info__gallery"');
        expect(view).toMatch(/hasPermission\('settings'\) && \(\s*<button\s+type="button"\s+className="nitro-room-info__camera"/);
        expect(view).not.toContain("useHasPermission('acc_camera')");
        expect(view).toContain('<FaCamera />');
    });

    it('puts the picture beside the summary and never squashes a row', () => {
        expect(view).toMatch(/<div className="nitro-room-info__body">\s*<div className="nitro-room-info__gallery">/);
        expect(view).toContain('<div className="nitro-room-info__summary">');
        expect(rule('.nitro-room-info__body')).toContain('grid-template-columns: calc(var(--room-info-thumb) + 2 * var(--room-info-gap)) minmax(0, 1fr)');
        expect(rule('.nitro-room-info .nitro-room-info__content > *')).toContain('flex: 0 0 auto');
        expect(rule('.nitro-room-info__links')).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
        expect(rule('.nitro-room-info__chip--wide')).toContain('min-height: 40px');
    });

    it('lays the room actions two abreast with the report one in red across the row', () => {
        expect(rule('.nitro-room-info__actions')).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
        expect(rule('.nitro-room-info__action--wide')).toContain('grid-column: 1 / -1');
        expect(view).toContain('className="nitro-room-info__action nitro-room-info__action--wide nitro-room-info__action--danger"');
        expect(rule('.nitro-room-info__action')).toContain('border-radius: var(--ui-radius-pill)');
        expect(rule('.nitro-room-info__action')).toContain('background: var(--ui-pill-fill)');
        expect(rule('.nitro-room-info__action--danger')).toContain('background: var(--ui-danger)');
        expect(rule('.nitro-room-info__action.nitro-room-info__action--danger,\n.nitro-room-info__action.nitro-room-info__action--danger > span')).toContain('color: var(--ui-text-inverse)');
        expect(rule('.nitro-room-info__action.nitro-room-info__action--danger,\n.nitro-room-info__action.nitro-room-info__action--danger > span')).toContain('font-weight: 800');
        expect(view).not.toContain('habbo-btn-primary');
        expect(view).not.toContain('habbo-btn-danger');
    });

    it('on touch drops the width floor so the zoom stays 1 and grows the type and the pills', () => {
        expect(touch).toContain('@media (pointer: coarse), (hover: none)');
        expect(touchRule('.nitro-card-shell.nitro-room-info')).toContain('min-width: 320px');
        expect(touchRule('.nitro-card-shell.nitro-room-info')).toContain('min-height: 320px');
        expect(touchRule('.nitro-card-shell.nitro-room-info')).toContain('--room-info-pill-h: 48px');
        expect(touchRule('.nitro-room-info__name')).toContain('font-size: 22px');
        expect(touchRule('.nitro-room-info__chip')).toContain('height: 52px');
        expect(touchRule('.nitro-room-info__chip-value')).toContain('font-size: 16px');
        expect(touchRule('.nitro-room-info__action')).toContain('font-size: 15.5px');
        expect(touchRule('.nitro-room-info__toggle')).toContain('width: 44px');
        expect(touch).toMatch(/@media \(orientation: portrait\) \{\s*\.nitro-room-info__body \{\s*grid-template-columns: minmax\(0, 1fr\);/);
    });

    it('keeps the home and favourite toggles as lit pills', () => {
        expect(rule('.nitro-room-info__toggle.is-on')).toContain('background: var(--ui-accent)');
        expect(view).toContain("isHomeRoom && 'is-on is-home'");
        expect(view).toContain("isRoomInFavouritesList && 'is-on'");
    });
});
