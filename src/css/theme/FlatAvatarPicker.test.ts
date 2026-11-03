import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The avatar effects window and its hand items twin share one flat window: the
 * avatar on the catalog stage picture instead of a generated room, pill rows in
 * the list, the brand-row header. Neither view carries Tailwind colours of its
 * own any more, and neither list is hardcoded: effects come from the effect map,
 * hand items from the handitem<N> texts.
 */
describe('flat avatar picker chrome', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatAvatarPicker.css');
    const entry = read('src/index.tsx');
    const window = read('src/components/avatar-picker/AvatarPickerWindow.tsx');
    const stage = read('src/components/avatar-picker/AvatarStagePreviewView.tsx');
    const effects = read('src/components/avatar-effects/AvatarEffectsView.tsx');
    const handItems = read('src/components/hand-items/HandItemsView.tsx');
    const main = read('src/components/MainView.tsx');
    const hook = read('src/hooks/avatar-effects/useAvatarEffects.ts');
    const previewer = read('../olympus-renderer/packages/room/src/RoomPreviewer.ts');
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('is imported by the entry point after the other flat windows', () => {
        expect(entry).toContain("import './css/theme/FlatAvatarPicker.css';");
        expect(entry.indexOf('FlatAvatarPicker.css')).toBeGreaterThan(entry.indexOf('FlatAchievements.css'));
    });

    it('touches no window other than the picker', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.length).toBeGreaterThan(20);
        for (const selector of selectors) expect(selector).toMatch(/^\.(nitro-card-shell\.)?avatar-picker-/);
    });

    it('puts the avatar on the catalog stage picture, not in a generated room', () => {
        expect(stage).toContain("from '../../assets/images/catalog/preview-backdrop.webp'");
        expect(stage).toContain('backgroundColor = null');
        expect(stage).toContain('updateRoomWallsAndFloorVisibility(false, false)');
        expect(stage).toContain('previewAnchor = STAGE_ANCHOR');
        expect(stage).toContain('RoomObjectVariable.FIGURE_CARRY_OBJECT');
        expect(window).not.toContain('bg-gradient-to-b');
    });

    it('keeps the hotel sign in the frame and the picture sharp', () => {
        expect(stage).toContain('backgroundImageFollowsZoom = false');
        expect(stage).toContain('const STAGE_FOCUS = { x: 1, y: 0.35 };');
        expect(stage).toContain('backgroundImageFocus = STAGE_FOCUS');
        expect(previewer).toContain("scaleMode: 'linear', autoGenerateMipmaps: true");
        expect(previewer).toContain('this._backgroundImageFollowsZoom ? this._previewCanvasScale : 1');
        expect(previewer).toContain('* this._backgroundImageFocus.x');
    });

    it('lays the caption and the actions over the foot of a full-height stage', () => {
        expect(window).toContain('className="avatar-picker-hero"');
        expect(window).toContain('className="avatar-picker-hero__foot"');
        expect(window).toContain('height={HERO_HEIGHT}');
        expect(rule('.nitro-card-shell.avatar-picker-window')).toContain('--picker-hero-h: 428px;');
        expect(window).toMatch(/const HERO_HEIGHT = 428;/);
        expect(rule('.avatar-picker-window .avatar-picker-hero__foot')).toContain('position: absolute;');
        expect(rule('.avatar-picker-window .avatar-picker-row')).toContain('border-radius: var(--ui-radius-md);');
        expect(rule('.avatar-picker-window .avatar-picker-hero__shade')).toContain('height: 40%;');
    });

    it('draws the stage at twice the size at least, so the photo is not pixelated on 1:1 monitors either', () => {
        const layout = read('src/common/layout/LayoutRoomPreviewerView.tsx');

        expect(layout).toContain('resolution = 1 } = props');
        expect(layout).toContain('TextureUtils.createRenderTexture(canvasWidth, canvasHeight)');
        expect(layout).toContain("resolution === 1 ? 'pixelated' : 'auto'");
        expect(stage).toContain('const STAGE_MIN_RESOLUTION = 2;');
        expect(stage).toContain('Math.max(STAGE_MIN_RESOLUTION, window.devicePixelRatio || 1)');
        expect(stage).toContain('previewCanvasScale = AVATAR_SCALE * resolution');
        expect(stage).toContain('resolution={resolution}');
        expect(stage).toContain('const STAGE_ANCHOR: IRoomPreviewAnchor = { x: -20, y: 45 };');
    });

    it('draws the rows and buttons with the theme tokens', () => {
        expect(css).not.toMatch(/#3a78c4|#cfe1f5|#eef3f9/);
        expect(rule('.avatar-picker-window .avatar-picker-row')).toContain('background: var(--ui-pane);');
        expect(rule('.avatar-picker-window .avatar-picker-row.is-selected')).toContain('background-image: var(--ui-pill-active-fill);');
        expect(rule('.avatar-picker-window .avatar-picker-action.is-primary')).toContain('box-shadow: var(--ui-pill-active-glow);');
        expect(rule('.avatar-picker-header-title')).toContain('font-size: 22px;');
    });

    it('feeds both windows from data, not from a list in the code', () => {
        expect(effects).toContain("getValue<string>('avatar.effectmap.url')");
        expect(effects).toContain('effectDisplayName(');
        expect(effects).toContain("':enable'");
        expect(effects).toContain('isOwned(selectedId)) activateEffect(selectedId)');
        expect(handItems).toContain("getKeysWithPrefix('handitem')");
        expect(handItems).not.toMatch(/\[\s*\d+\s*,\s*\d+/);
        expect(handItems).toContain('RoomUnitDropHandItemComposer');
        expect(main).toContain('<HandItemsView />');
    });

    it('wears and removes effects with the enable packet, not the timer one', () => {
        expect(hook).toContain('new AvatarEffectSelectedComposer(type)');
        expect(hook).not.toContain('new AvatarEffectActivatedComposer(');
        expect(effects).toContain('activateEffect(0)');
    });
});
