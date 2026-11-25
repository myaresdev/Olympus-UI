import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The avatar editor becomes the mockup's three-column glass window: category
 * pills and sub-categories in a sidebar card, counted tile grid with the New /
 * HC filters and the colour block in the centre, the avatar on a lit stage
 * with layers, actions and Save on the right.
 */
describe('flat avatar editor', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatAvatarEditor.css');
    const entry = read('src/index.tsx');
    const editorView = read('src/components/avatar-editor/AvatarEditorView.tsx');
    const modelView = read('src/components/avatar-editor/AvatarEditorModelView.tsx');
    const tileView = read('src/components/avatar-editor/figure-set/AvatarEditorFigureSetItemView.tsx');
    const colorPanel = read('src/components/avatar-editor/palette-set/AvatarEditorColorPanelView.tsx');
    const paletteView = read('src/components/avatar-editor/palette-set/AvatarEditorPaletteSetView.tsx');
    const previewView = read('src/components/avatar-editor/AvatarEditorFigurePreviewView.tsx');
    const hook = read('src/hooks/avatar-editor/useAvatarEditor.ts');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the AIR sheet and loads after the theme tokens', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatAvatarEditor.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatSkin.css'));
        expect(stylesheets).not.toContain('./css/avatar-editor/AvatarEditorView.css');
        expect(existsSync(join(process.cwd(), 'src/css/avatar-editor/AvatarEditorView.css'))).toBe(false);
    });

    it('touches nothing outside the editor window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector && !selector.startsWith('@') && selector !== 'to');

        expect(selectors.length).toBeGreaterThan(60);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-avatar-editor/);
    });

    it('opens as one wide window in three columns under the standard header', () => {
        expect(editorView).toContain('<NitroCardView className="nitro-avatar-editor" uniqueKey="avatar-editor">');
        expect(editorView).toContain('<NitroCardHeaderView headerText="" onCloseClick={() => setIsVisible(false)}>');
        expect(editorView).toContain('className="nitro-avatar-editor__brand-title"');
        expect(editorView).not.toContain('nitro-avatar-editor__title-row');
        expect(rule('.nitro-avatar-editor.nitro-card-shell')).toContain('width: 1240px;');
        // The corner handle only works when the shell is free to leave its opening size.
        expect(rule('.nitro-avatar-editor.nitro-card-shell')).toContain('min-width: 720px;');
        expect(rule('.nitro-avatar-editor.nitro-card-shell')).toContain('min-height: 580px;');
        // Below 1000px the sidebar keeps only its icons and the stage column slims down.
        expect(rule('.nitro-avatar-editor.nitro-card-shell')).toContain('container: avatar-editor / size;');
        expect(css).toContain('@container avatar-editor (max-width: 1000px)');
        expect(css).toContain('--ae-sidebar-w: 76px;');
        // Below 640px (a phone in landscape) the header, stage and pills give up height so the
        // layers and the sub-categories keep room instead of collapsing to a title.
        expect(css).toContain('@container avatar-editor (max-height: 640px)');
        expect(css).toContain('        height: 210px;');
        expect(css).toContain('    .nitro-avatar-editor__subcategory {\n        height: 30px;');
        expect(editorView).toContain('<AvatarEditorIcon className="nitro-avatar-editor__subcategory-icon" icon={category.setType}');
        expect(editorView).toContain("<span>{LocalizeText('avatareditor.generic.boy')}</span>");
        expect(rule('.nitro-avatar-editor.nitro-card-shell')).not.toContain('max-width');
        expect(rule('.nitro-avatar-editor.nitro-card-shell')).not.toContain('max-height');
        expect(rule('.nitro-avatar-editor .nitro-avatar-editor__content')).toContain('grid-template-columns: var(--ae-sidebar-w) minmax(0, 1fr) var(--ae-side-w);');
        expect(rule('.nitro-avatar-editor__sidebar,\n.nitro-avatar-editor__side')).toContain('background: var(--ui-pane);');
    });

    it('lists categories as pills, the open one in the accent, with its sub-categories below', () => {
        expect(editorView).toContain("className={`nitro-avatar-editor__category${page === 'model' && activeModelKey === modelKey ? ' is-active' : ''}`}");
        expect(editorView).toContain('GetAvatarEditorLabel(modelKey)');
        expect(editorView).toContain('onClick={() => setActiveSetType(category.setType)}');
        expect(editorView).toContain('setPage(AVATAR_EDITOR_FAVOURITES_PAGE)');
        expect(editorView).toContain('setPage(AvatarEditorFigureCategory.WARDROBE)');
        expect(rule('.nitro-avatar-editor__category.is-active')).toContain('background-image: var(--ui-pill-active-fill);');
        expect(rule('.nitro-avatar-editor__subcategory.is-active')).toContain('background: color-mix(in srgb, var(--ui-paper) 85%, transparent);');
    });

    it('draws each sub-category with its icon in both sidebars, lined up with the category labels', () => {
        const icon = rule('.nitro-avatar-editor__subcategory .nitro-avatar-editor__subcategory-icon');

        expect(icon).not.toContain('display: none');
        // Same box width as the category icons, so the two lists of labels share a left edge.
        expect(icon).toContain('width: 44px;');
        expect(rule('.nitro-avatar-editor__subcategory .nitro-avatar-editor__subcategory-icon img')).toContain('object-fit: none;');
        expect(css).not.toContain('.nitro-avatar-editor__subcategory::before');
        expect(css).not.toContain('.nitro-avatar-editor__subcategory.is-active::before');
    });

    it('counts the articles and filters them by New and HC', () => {
        expect(modelView).toContain('const NEW_PART_COUNT = 12;');
        expect(modelView).toContain("if (hcOnly && !(item.partSet?.clubLevel > 0)) return false;");
        expect(modelView).toContain('if (newOnly && !newPartIds.has(item.id)) return false;');
        expect(modelView).toContain('<AvatarEditorGridHeader count={articleCount} label={label}>');
    });

    it('draws the parts as glass tiles with a check, an HC tag and a favourite star', () => {
        expect(tileView).toContain('nitro-avatar-editor__tile-check');
        expect(tileView).toContain("isHC && <span className=\"nitro-avatar-editor__tile-tag\">HC</span>");
        expect(tileView).toContain('toggleFavouritePart?.(modelKey, setType, partItem.id);');
        expect(hook).toContain("const FAVOURITES_STORAGE_KEY = 'nitro.avatar-editor.favourites';");
        expect(rule('.nitro-avatar-editor .nitro-avatar-editor__tile')).toContain('box-shadow: var(--ae-rim), var(--ae-lift);');
        expect(rule('.nitro-avatar-editor .nitro-avatar-editor__tile.is-selected')).toContain('box-shadow: var(--ae-accent-ring), var(--ae-lift);');
        expect(rule('.nitro-avatar-editor .nitro-avatar-editor__tile-image')).toContain('image-rendering: pixelated;');
    });

    it('shows the colour as a round swatch with its hex, a nearest picker, round palette and a hue slider', () => {
        expect(colorPanel).toContain('type="color"');
        expect(colorPanel).toContain('className="nitro-avatar-editor__hue"');
        expect(colorPanel).toContain('selectNearest(hslToRgb(Number(event.target.value), Math.max(saturation, 0.35), lightness))');
        expect(colorPanel).toContain('createThrottledApplier((pick) => applyColorRef.current?.(pick), COLOR_APPLY_INTERVAL_MS)');
        expect(colorPanel).toContain('if (colorId === null || colorId === selectedColor?.id) return;');
        expect(tileView).toContain('setTimeout(loadImage, isRecolor ? THUMBNAIL_RECOLOR_DELAY_MS : 0)');
        expect(tileView).toContain('clearTimeout(startTimeout);');
        expect(rule('.nitro-avatar-editor__color-swatch')).toContain('border-radius: 50%;');
        expect(rule('.nitro-avatar-editor__swatch')).toContain('border-radius: 50%;');
        expect(rule('.nitro-avatar-editor__swatch.is-selected')).toContain('var(--ui-accent)');
    });

    it('fills the colour block: three whole rows of swatches, the hue slider on the last line', () => {
        // 3px padding + three 24px rows + two 6px gaps + 3px padding.
        expect(rule('.nitro-avatar-editor__swatches')).toContain('max-height: 90px;');
        expect(rule('.nitro-avatar-editor__swatches')).toContain('gap: 6px;');
        expect(rule('.nitro-avatar-editor__swatches')).toContain('padding: 3px;');
        expect(rule('.nitro-avatar-editor__swatch')).toContain('height: 24px;');
        expect(rule('.nitro-avatar-editor__color-palette')).toContain('align-self: stretch;');
        expect(rule('.nitro-avatar-editor__color-palette')).toContain('justify-content: space-between;');
        expect(rule('.nitro-avatar-editor__hue')).toContain('margin: 0 0 4px;');
    });

    it('keeps the exact picked colour without adding a swatch to the palette', () => {
        expect(colorPanel).toContain('EncodeCustomColorId((rgb[0] << 16) | (rgb[1] << 8) | rgb[2])');
        expect(colorPanel).toContain("AvatarEditorText('avatareditor.color.custom', 'Personalizzato')");
        expect(paletteView).not.toContain('is-custom');
        expect(css).not.toContain('.is-custom');
    });

    it('puts the avatar at 2x on the stage with the rotation knob and the direction dots', () => {
        expect(previewView).toContain('<LayoutAvatarImageView direction={direction} figure={getFigureString} gender={gender} pixelScale={figurePixels} />');
        expect(previewView).not.toContain('scale={2}');
        expect(previewView).toContain('DIRECTIONS.map((value) =>');
        expect(rule('.nitro-avatar-editor__stage-figure .avatar-image')).toContain('background-size: calc(90px * var(--ae-figure-scale)) calc(130px * var(--ae-figure-scale));');
        expect(previewView).toContain("style={{ '--ae-figure-scale': figureScale } as CSSProperties}");
        expect(previewView).toContain('getStageFigureDevicePixels(devicePixelRatio, getStageFigureMaxHeight(stageHeight))');
        expect(previewView).toContain('new ResizeObserver((entries) => setStageHeight(entries[0]?.contentRect.height ?? 0))');
        expect(previewView).toContain('<div ref={stageRef} className="nitro-avatar-editor__stage">');
        expect(rule('.nitro-avatar-editor__stage-figure .avatar-image')).toContain('image-rendering: pixelated;');
        expect(rule('.nitro-avatar-editor__stage-figure')).toContain('width: calc(90px * var(--ae-figure-scale));');
        expect(rule('.nitro-avatar-editor__stage-room')).toContain('translateX(calc(-50% + var(--ae-room-shift)))');
        expect(previewView).toContain('className="nitro-avatar-editor__stage-room"');
        expect(previewView).not.toContain('__stage-arc');
        expect(rule('.nitro-avatar-editor__stage-room')).toContain('width: var(--ae-room-zoom);');
        expect(rule('.nitro-avatar-editor__stage-room')).toContain('max-width: none;');
        expect(rule('.nitro-avatar-editor__stage-room')).toContain('bottom: var(--ae-room-sink);');
        expect(rule('.nitro-avatar-editor__dot.is-active')).toContain('background: var(--ui-accent);');
    });

    it('draws the sidebar pixel art at its native size instead of scaling it into a square', () => {
        expect(rule('.nitro-avatar-editor__category-icon')).toContain('object-fit: none;');
        expect(rule('.nitro-avatar-editor__category-icon')).toContain('width: 44px;');
        expect(rule('.nitro-avatar-editor__gender .avatar-editor-icon img')).toContain('object-fit: none;');
        expect(rule('.nitro-avatar-editor__gender .avatar-editor-icon img')).toContain('height: 28px;');
        const icons = read('src/components/avatar-editor/AvatarEditorIcon.tsx');
        expect(icons).toContain("import maleIcon from '../../assets/images/avatareditor/male-icon.png';");
        expect(icons).toContain("import femaleIcon from '../../assets/images/avatareditor/female-icon.png';");
        expect(rule('.nitro-avatar-editor .nitro-avatar-editor__save')).toContain('border-radius: var(--ui-radius-pill);');
    });
});
