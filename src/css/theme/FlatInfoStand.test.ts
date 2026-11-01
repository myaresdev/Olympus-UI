import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The user infostand becomes the wide glass card of the mockup: the avatar on
 * a lit stage to the left, the name with an online dot, the score chip, the
 * motto chip, the yellow badge pill and the row of badge circles to the right.
 * Every rule is scoped under .nitro-infostand so the bot, pet and furniture
 * stands keep the AIR sheet, and the file has to load after InfoStand.css.
 */
describe('flat user infostand', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatInfoStand.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/room/widgets/avatar-info/infostand/InfoStandWidgetUserView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the AIR infostand sheet', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatInfoStand.css')).toBeGreaterThan(stylesheets.indexOf('./css/room/InfoStand.css'));
        expect(stylesheets.indexOf('./css/theme/FlatInfoStand.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
    });

    it('touches nothing outside the user infostand', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.filter((selector) => !selector.includes('nitro-infostand--user'))).toEqual([]);
    });

    it('draws the card as a two-column glass sheet', () => {
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('grid-template-columns: var(--infostand-stage-w) minmax(0, 1fr)');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('border-image: none');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('--infostand-stage-w: max(118px, calc(68px * var(--infostand-figure-scale) + 8px))');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('--infostand-w: calc(302px + var(--infostand-stage-w))');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('backdrop-filter: var(--ui-window-blur)');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('--infostand-danger-fill: linear-gradient(180deg, #ff8e86 0%, #f5423a 60%, var(--ui-danger) 100%)');
        expect(rule('.nitro-infostand--user .nitro-infostand__stage')).toContain('background: var(--ui-pane)');
        expect(rule('.nitro-infostand--user .nitro-infostand__home')).toContain('border-radius: var(--ui-radius-pill)');
        // No podium: a beam over the whole figure and a pool of light under the feet, both
        // sized with the figure, which stands on the floor.
        expect(view).not.toContain('nitro-infostand__podium');
        expect(css).not.toContain('nitro-infostand__podium');
        expect(css).toContain('.nitro-infostand--user .nitro-infostand__avatar-well.background-0,');
        expect(rule('.nitro-infostand--user .nitro-infostand__avatar-well::before')).toContain('clip-path: polygon(30% 0, 70% 0, 100% 100%, 0 100%)');
        expect(rule('.nitro-infostand--user .nitro-infostand__avatar-well::after')).toContain('width: calc(64px * var(--infostand-figure-scale))');
        expect(rule('.nitro-infostand--user .nitro-infostand__avatar-well .avatar-image')).toContain('margin-bottom: 0');
        expect(rule('.nitro-infostand--user .nitro-infostand__avatar-well')).toContain('padding-bottom: 0');
    });

    it('shades every surface with a vertical gradient, never a blurred inset glow', () => {
        expect(rule('.nitro-infostand--user .nitro-infostand__stage')).toContain('background-image: var(--infostand-stage-fill)');
        expect(rule('.nitro-infostand--user .nitro-infostand__score')).toContain('background-image: var(--infostand-soft-fill)');
        expect(rule('.nitro-infostand--user .nitro-infostand__motto')).toContain('background-image: var(--infostand-chip-fill)');
        expect(rule('.nitro-infostand--user .nitro-infostand__groups-cta')).toContain('background-image: var(--infostand-accent-fill)');
        expect(rule('.nitro-infostand--user .nitro-infostand__badge-circle')).toContain('background: var(--infostand-circle-fill)');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('--infostand-circle-fill: radial-gradient(circle at 50% 50%, rgba(178, 197, 228, .62) 0%');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('var(--ui-paper) 100%)');
        expect(rule('.nitro-infostand--user .nitro-infostand__badge-circle')).toContain('box-shadow: var(--infostand-circle-glow)');
        expect(rule('.nitro-infostand.nitro-infostand--user:not([class*="card-background-"])')).toContain('background-image: var(--ui-window-fill)');
        expect(rule('.nitro-infostand--user .nitro-infostand__home')).toContain('background: var(--infostand-chip-fill)');
        expect(rule('.nitro-infostand--user .nitro-infostand__close')).toContain('background: var(--infostand-danger-fill)');
        expect(rule('.nitro-infostand--user .nitro-infostand__close')).not.toContain('inset');
        expect(rule('.nitro-infostand--user .nitro-infostand__score')).toContain('box-shadow: var(--infostand-accent-glow)');
        expect(rule('.nitro-infostand--user .nitro-infostand__groups-cta')).toContain('box-shadow: var(--infostand-accent-glow)');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('--infostand-accent-fill: var(--ui-pill-active-fill)');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('--infostand-accent-glow: inset 0 0 0 1.5px color-mix(in srgb, var(--ui-paper) 90%, transparent), 0 0 18px 4px color-mix(in srgb, var(--ui-accent) 55%, transparent)');
        expect(css).not.toContain('--ui-pill-glow');
        expect(css).not.toContain('--ui-pill-active-glow');
        expect(css).not.toContain('--ui-pane-glow');
    });

    it('draws the body as name, score chip, motto chip, groups pill and a 4x2 badge grid', () => {
        expect(rule('.nitro-infostand--user .nitro-infostand__identity')).toContain('font-size: 18px');
        expect(view).not.toContain('nitro-infostand__online');
        expect(rule('.nitro-infostand--user .nitro-infostand__groups-cta')).toContain('background: var(--ui-accent-light)');
        expect(rule('.nitro-infostand--user .nitro-infostand__badge-grid')).toContain('grid-template-columns: repeat(4, var(--infostand-circle))');
        expect(rule('.nitro-infostand--user .nitro-infostand__badge-circle')).toContain('width: var(--infostand-circle)');
        expect(rule('.nitro-infostand--user .nitro-infostand__badge-circle')).toContain('border-radius: var(--ui-radius-pill)');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('--infostand-circle: 62px');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('--infostand-slot: 40px');
        expect(rule('.nitro-infostand--user .nitro-infostand__badge-slot')).toContain('width: var(--infostand-slot) !important');
        expect(rule('.nitro-infostand--user .nitro-infostand__badge-slot .badge-image')).toContain('max-width: 100%');
        expect(rule('.nitro-infostand--user .nitro-infostand__badge-slot .badge-image')).not.toContain('width: var(');
    });

    it('marks the name as a link with the hand and an accent underline, never the primary blue', () => {
        const hover = rule('.nitro-infostand--user .nitro-infostand__profile-link:hover .nitro-infostand__name');

        expect(rule('.nitro-infostand--user .nitro-infostand__profile-link')).toContain('cursor: pointer');
        expect(hover).toContain('text-decoration: underline');
        expect(hover).toContain('text-decoration-color: var(--ui-accent-strong)');
        expect(hover).not.toContain('color: var(--ui-primary)');
        expect(css).not.toContain('--ui-primary');
        expect(css).toMatch(/\.nitro-infostand--user \.nitro-infostand__profile-link:hover \.nitro-infostand__identity,\n\.nitro-infostand--user \.nitro-infostand__profile-link:hover \.nitro-infostand__identity \.text-white \{\n {4}color: var\(--ui-text\);/);
    });

    it('renders every badge slot and the favourite group in the "all groups" pill', () => {
        expect(view).toContain('className={`nitro-infostand nitro-infostand--user');
        expect(view).toContain("GetConfigurationValue<number>('user.badges.max.slots', 8)");
        expect(view).toContain('{badgeSlots.map((slotIndex) => (');
        expect(view).toContain("infostandText('infostand.groups.all', 'Tutti i gruppi')");
        expect(view).toContain('badgeCode={groupBadgeId}');
        expect(view).toContain('useGroupBadge(avatarInfo?.groupId ?? -1)');
        expect(rule('.nitro-infostand--user .nitro-infostand__groups-badge')).toContain('background: transparent');
        expect(rule('.nitro-infostand--user .nitro-infostand__groups-badge')).not.toContain('overflow: hidden');
        expect(css).toContain('.nitro-infostand--user .nitro-infostand__groups-badge .group-badge {\n    filter: drop-shadow(0 2px 6px rgba(240, 160, 0, .9))');
        expect(rule('.nitro-infostand--user .nitro-infostand__groups-cta')).toContain('padding: 3px 14px 3px 22px');
        expect(view).toContain('GetGroupInformation(avatarInfo.groupId)');
        expect(view).not.toContain('foldedCount');
        expect(view).not.toContain('ROW_SLOTS');
        expect(view).not.toContain('nitro-infostand__badges-hero');
        expect(view).not.toContain('nitro-infostand__rule');
        expect(view).not.toContain('home-icon.png');
        expect(view).not.toContain('pencil-icon.png');
    });

    it('replaces the lit stage with the picked look and draws avatar, stand and overlay crisp at one scale', () => {
        expect(view).toContain('const hasCustomLook = [backgroundId, standId, overlayId].some((id) => (id ?? 0) > 0);');
        expect(view).toContain("${hasCustomLook ? ' is-custom' : ''}");
        expect(rule('.nitro-infostand--user .nitro-infostand__avatar-well.is-custom::before,\n.nitro-infostand--user .nitro-infostand__avatar-well.is-custom::after')).toContain('display: none');
        // A whole number of device pixels per sprite pixel, as on the avatar editor stage:
        // 1.25 CSS on a 125% screen was 1.56 device pixels and blurred the imager bitmap.
        expect(view).toContain("import { getInfostandFigure, useInfostandZoom } from './InfoStandFigureScale';");
        expect(view).toContain('const { pixels: figurePixels, scale: figureScale } = getInfostandFigure(devicePixelRatio, laptopZoom);');
        expect(view).toContain("style={{ '--infostand-figure-scale': figureScale } as CSSProperties}");
        expect(view).toContain('<LayoutAvatarImageView direction={2} figure={avatarInfo.figure} pixelScale={figurePixels} />');
        expect(rule('.nitro-infostand.nitro-infostand--user')).toContain('--infostand-figure-scale: 1;');
        expect(rule('.nitro-infostand--user .nitro-infostand__stage')).toContain('min-height: calc(130px * var(--infostand-figure-scale) + 54px)');
        expect(rule('.nitro-infostand--user .nitro-infostand__avatar-well .avatar-image')).toContain('background-size: calc(90px * var(--infostand-figure-scale)) calc(130px * var(--infostand-figure-scale))');
        expect(rule('.nitro-infostand--user .nitro-infostand__avatar-well .avatar-image')).toContain('image-rendering: pixelated');
        const sprites = rule('.nitro-infostand--user .nitro-infostand__avatar-well .profile-stand,\n.nitro-infostand--user .nitro-infostand__avatar-well .profile-overlay');
        expect(sprites).toContain('width: calc(68px * var(--infostand-figure-scale))');
        expect(sprites).toContain('height: calc(135px * var(--infostand-figure-scale))');
        expect(sprites).toContain('background-size: 100% 100%');
        // Sprites on the stage floor; the figure where the overlay bodies are drawn for it
        // (body 6 rows higher in the sprite than in the bitmap, canvas shows the bitmap 8px up).
        expect(sprites).toContain('bottom: 0;');
        const customFigure = rule('.nitro-infostand--user .nitro-infostand__avatar-well.is-custom .avatar-image');
        expect(customFigure).toContain('margin-bottom: calc(3px * var(--infostand-figure-scale))');
        expect(customFigure).toContain('left: calc(-2px * var(--infostand-figure-scale))');
        // The sprites carry the classic box's 1px rounded frame in their outer pixels.
        expect(sprites).toContain('clip-path: inset(calc(2px * var(--infostand-figure-scale)) round calc(6px * var(--infostand-figure-scale)))');
        // The 118px well is narrower than the 144px canvas: shrinking it squashes the bitmap.
        expect(rule('.nitro-infostand--user .nitro-infostand__avatar-well .avatar-image')).toContain('flex: none');
        expect(sprites).not.toContain('cover');
        expect(rule('.nitro-infostand--user .nitro-infostand__avatar-well.profile-background')).toContain('background-size: cover');
    });

    it('zooms itself down on a laptop viewport, where the fit zoom of the cards never reaches it', () => {
        expect(css).toMatch(/@media \(max-height: 700px\) \{\s*\.nitro-infostand\.nitro-infostand--user \{\s*zoom: \.85;/);
        expect(css).toMatch(/@media \(max-height: 600px\) \{\s*\.nitro-infostand\.nitro-infostand--user \{\s*zoom: \.75;/);
    });
});
