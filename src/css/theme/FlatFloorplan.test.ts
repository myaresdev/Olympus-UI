import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The floor plan editor takes the glass look of the other windows: brand
 * header with the door sprite, drawing tools and pickers as pills, the canvas
 * and the height picker on panes, the toggles and the actions as pills.
 */
describe('flat floor plan editor', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatFloorplan.css');
    const entry = read('src/index.tsx');
    const dir = 'src/components/floorplan-editor/';
    const view = read(`${dir}FloorplanEditorView.tsx`);
    const parts = ['FloorplanToolbar', 'FloorplanOptionsPanel', 'FloorplanHeightPicker', 'FloorplanCanvasSVG', 'FloorplanImportExport'].map((name) => read(`${dir}views/${name}.tsx`));
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';
    const touch = css.slice(css.indexOf('@media (pointer: coarse), (hover: none)'));
    const touchRule = (selector: string) => touch.match(new RegExp(`\\n    ${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('on touch drops the size floor so the zoom stays 1, grows the pills and scrolls to the footer', () => {
        expect(touch).toContain('@media (pointer: coarse), (hover: none)');
        expect(touchRule('.nitro-card-shell.nitro-floorplan-editor')).toContain('min-width: 320px');
        expect(touchRule('.nitro-card-shell.nitro-floorplan-editor')).toContain('min-height: 440px');
        expect(touchRule('.nitro-card-shell.nitro-floorplan-editor')).toContain('--floorplan-tool: 48px');
        expect(touchRule('.nitro-card-shell.nitro-floorplan-editor')).toContain('--floorplan-pill-h: 44px');
        expect(touchRule('.nitro-card-shell.nitro-floorplan-editor--import')).toContain('min-width: 320px');
        expect(touchRule('.nitro-floorplan-editor .nitro-floorplan-editor__content')).toContain('overflow-y: auto !important');
        expect(touchRule('.nitro-floorplan-editor__body > .nitro-floorplan-editor__stage')).toContain('min-height: 240px');
        expect(touchRule('.nitro-floorplan-editor .nitro-floorplan-editor__content > .nitro-floorplan-editor__body')).toContain('flex-direction: column');
        expect(touchRule('.nitro-floorplan-editor .nitro-floorplan-editor__segment')).toContain('font-size: 14px');
        expect(touchRule('.nitro-floorplan-editor .nitro-floorplan-editor__pill,\n    .nitro-floorplan-editor .nitro-floorplan-editor__pill > span')).toContain('font-size: 15px');
        expect(touchRule('.nitro-floorplan-editor .fp-stage-hint')).toContain('display: none');
        expect(touchRule('.nitro-floorplan-editor .fp-round-btn')).toContain('width: 40px');
    });

    it('loads after the room settings theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatFloorplan.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatRoomSettings.css'));
    });

    it('scopes every rule under the floor plan window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/:where\((?:[^()]|\([^()]*\))*\)/g, ':where()')
            .split('}')
            .map((block) => block.split('{')[0].trim())
            .filter((selector) => selector && !selector.startsWith('@'))
            .flatMap((selector) => selector.split(',').map((part) => part.trim()));

        expect(selectors.length).toBeGreaterThan(50);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-(card-shell\.nitro-)?floorplan-editor/);
    });

    it('draws the brand header with the door sprite and the area under the title', () => {
        expect(view).toContain('headerText=""');
        expect(view).toContain('isResizable={false}');
        expect(view).toContain("import floorplanLogo from '../../assets/images/floorplaneditor/door-direction-0.png'");
        expect(view).toContain('className="nitro-floorplan-editor__brand-subtitle"');
        expect(view).not.toContain('theme="primary-slim"');
        expect(rule('.nitro-floorplan-editor__brand-icon img')).toContain('width: 80px');
        expect(rule('.nitro-floorplan-editor__brand-icon img')).toContain('image-rendering: pixelated');
        expect(rule('.nitro-floorplan-editor .nitro-card-header-shell')).toContain('min-height: var(--floorplan-header-h) !important');
    });

    it('turns the tools and the pickers into pills, the active one on the accent', () => {
        expect(parts[0]).toContain("className={`nitro-floorplan-editor__tool${active ? ' is-active' : ''}`}");
        expect(parts[1]).toContain("className={`nitro-floorplan-editor__segment${value === t ? ' is-active' : ''}`}");
        expect(rule('.nitro-floorplan-editor__tool')).toContain('border-radius: var(--ui-radius-pill)');
        expect(rule('.nitro-floorplan-editor__tool.is-active')).toContain('background: var(--ui-accent)');
        expect(rule('.nitro-floorplan-editor__segments')).toContain('background: var(--ui-pane)');
        expect(rule('.nitro-floorplan-editor__segment.is-active')).toContain('color: var(--ui-accent-text)');
    });

    it('shows the pixel-art sprites 1:1, never scaled down', () => {
        expect(parts[1]).toContain('nitro-floorplan-editor__segments--door');
        expect(rule('.nitro-floorplan-editor__tool .nitro-icon')).not.toContain('scale(');
        expect(rule('.nitro-floorplan-editor__tool .nitro-icon')).toContain('image-rendering: pixelated');
        expect(rule('.nitro-floorplan-editor__segment--icon .nitro-icon')).not.toContain('scale(');
        expect(rule('.nitro-floorplan-editor__segments--door')).toContain('height: 51px');
        expect(rule('.nitro-floorplan-editor__segment--icon')).toContain('min-width: 86px');
        expect(css).toContain('--floorplan-tool: 44px');
    });

    it('puts the canvas and the height picker on panes with a glass zoom bar', () => {
        expect(parts[3]).toContain('className="nitro-floorplan-editor__canvas"');
        expect(parts[3]).toContain('className="nitro-floorplan-editor__zoom"');
        expect(parts[2]).toContain('className="nitro-floorplan-editor__height"');
        expect(rule('.nitro-floorplan-editor__canvas')).toContain('background: var(--ui-pane)');
        expect(rule('.nitro-floorplan-editor__height')).toContain('background: var(--ui-pane)');
        expect(rule('.nitro-floorplan-editor__svg')).not.toContain('canvas_floor_pattern.png');
        expect(parts[3]).toContain('patternUnits="userSpaceOnUse"');
        expect(parts[3]).toContain('const GRID_W = TILE_SIZE;');
        expect(rule('.nitro-floorplan-editor__zoom')).toContain('backdrop-filter: var(--ui-window-blur)');
    });

    it('keeps every test id and drops the Tailwind utility classes from the editor', () => {
        for (const id of ['tool-pan', 'tool-set', 'tool-square-select', 'tool-undo', 'entry-dir', 'wall-thickness', 'height-track', 'height-thumb', 'zoom-in', 'zoom-flip', 'import-save']) {
            expect([view, ...parts].some((source) => source.includes(id)), id).toBe(true);
        }

        for (const source of [view, ...parts]) {
            expect(source).not.toMatch(/\b(text|bg|border)-(zinc|emerald|amber)-\d/);
            expect(source).not.toMatch(/<(Base|Flex|Text|Button|ButtonGroup)\b/);
        }
    });

    it('lays the room properties out as cards beside the canvas, one label + control per row', () => {
        expect(view.indexOf('nitro-floorplan-editor__stage')).toBeLessThan(view.indexOf('<FloorplanOptionsPanel'));
        expect(parts[1]).toContain('className="nitro-floorplan-editor__side"');
        expect(parts[1]).not.toContain('nitro-floorplan-editor__row');
        expect(rule('.nitro-floorplan-editor__side')).toContain('flex: 0 0 var(--floorplan-side)');
        expect(rule('.nitro-floorplan-editor__card')).toContain('background: var(--ui-pane)');
        expect(rule('.nitro-floorplan-editor__field')).toContain('grid-template-columns: var(--floorplan-label) minmax(0, 1fr)');
    });

    it('redraws the opacity range with the accent fill and keeps the native picker under the swatch', () => {
        expect(parts[1]).toContain("'--floorplan-fill': `${alpha}%`");
        expect(rule('.nitro-floorplan-editor .nitro-floorplan-editor__slider')).toContain('appearance: none');
        expect(rule('.nitro-floorplan-editor__slider::-webkit-slider-runnable-track')).toContain('var(--ui-accent) 0 var(--floorplan-fill, 100%)');
        expect(rule('.nitro-floorplan-editor__slider::-moz-range-progress')).toContain('background: var(--ui-accent)');
        expect(rule('.nitro-floorplan-editor .nitro-floorplan-editor__swatch input')).toContain('opacity: 0');
    });

    it('adds the ambient card under the floor: switch, day strip under an invisible range, keyframe chips', () => {
        const card = read(`${dir}views/FloorplanAmbientCard.tsx`);

        expect(parts[1].indexOf("text('floor', 'Pavimento')")).toBeLessThan(parts[1].indexOf('<FloorplanAmbientCard'));
        expect(card).not.toMatch(/<(Base|Flex|Text|Button|ButtonGroup)\b/);
        expect(card).toContain("'--floorplan-daybar': dayGradient(ambient)");
        expect(rule('.nitro-floorplan-editor__switch.is-on')).toContain('background: var(--ui-accent)');
        expect(rule('.nitro-floorplan-editor__switch.is-on::after')).toContain('transform: translateX(16px)');
        expect(rule('.nitro-floorplan-editor__daybar')).toContain('background: var(--floorplan-daybar)');
        expect(rule('.nitro-floorplan-editor .nitro-floorplan-editor__daybar-input')).toContain('appearance: none');
        expect(rule('.nitro-floorplan-editor__daybar-input::-webkit-slider-runnable-track')).toContain('background: transparent');
        expect(rule('.nitro-floorplan-editor__stop-dot')).toContain('background: var(--floorplan-swatch)');
        expect(rule('.nitro-floorplan-editor .nitro-floorplan-editor__stop.is-active')).toContain('background: var(--ui-accent)');
        expect(touchRule('.nitro-floorplan-editor .nitro-floorplan-editor__stop')).toContain('height: 36px');
        expect(touchRule('.nitro-floorplan-editor__daybar')).toContain('height: 30px');
    });

    it('paints the revert pill red, the save pill yellow and the live toggle green when on', () => {
        expect(view).toContain('className="nitro-floorplan-editor__pill nitro-floorplan-editor__pill--danger" onClick={revertChanges}');
        expect(view).toContain('className="nitro-floorplan-editor__pill nitro-floorplan-editor__pill--accent" onClick={saveFloorChanges}');
        expect(view).toContain("nitro-floorplan-editor__pill--toggle is-live${liveSync ? ' is-on' : ''}");
        expect(rule('.nitro-floorplan-editor__pill--danger')).toContain('background: var(--ui-danger)');
        expect(rule('.nitro-floorplan-editor__pill--accent')).toContain('background: var(--ui-accent)');
        expect(rule('.nitro-floorplan-editor__pill--toggle.is-on.is-live')).toContain('background: var(--floorplan-live)');
    });
});
