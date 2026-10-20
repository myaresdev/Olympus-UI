import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const readSource = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('radial hub avatar', () => {
    it('shows the three-quarter pose used by the hotel view avatar', () => {
        const source = readSource('src/components/toolbar/ToolbarView.tsx');
        const matches = source.match(/airMeMenu=\{true\} direction=\{2\}/g) ?? [];

        expect(matches).toHaveLength(1);
        expect(source).not.toContain('airMeMenu={true} direction={3}');
        expect(source).not.toContain('airMeMenu={true} direction={1}');
    });

    it('crops a head and shoulders window that fills the 92px sphere at 2x on a 1:1 display', () => {
        const crop = readSource('src/common/layout/avatarImageCrop.ts');

        expect(crop).toContain('x: 23,');
        expect(crop).toContain('y: 32,');
        expect(crop).toContain('size: 46');
        expect(crop).toContain('pixelScale: 2');
    });

    it('bakes the face at the device factor the dock resolves, and never lets the browser resample it', () => {
        const source = readSource('src/components/toolbar/ToolbarView.tsx');
        const css = readSource('src/css/theme/FlatChrome.css').replace(/\r\n/g, '\n');

        expect(source).toContain("import { resolveDockScale } from './dockScale';");
        expect(source).toContain("root.style.setProperty('--tb-dock-scale', `${dockScale.scale}`);");
        expect(source).toContain('window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)');
        expect(source.match(/airMeMenu=\{true\} direction=\{2\} figure=\{userFigure\} pixelScale=\{faceFactor\}/g) ?? []).toHaveLength(1);
        expect(css).toMatch(/\.tb-slot-memenu \.tb-memenu-avatar \.tb-memenu-face-img \{[^}]*image-rendering: pixelated !important;/);
        expect(css).not.toMatch(/\.tb-memenu-face-img \{\n    image-rendering: auto/);
    });

    it('leaves the clipping to the sphere instead of baking a circle into the face', () => {
        const crop = readSource('src/common/layout/avatarImageCrop.ts');

        expect(crop).not.toContain('destination-in');
        expect(crop).not.toContain('circleRadius');
    });

    it('fills the hub sphere with the avatar box so nothing is cut square', () => {
        const css = readSource('src/css/theme/FlatChrome.css').replace(/\r\n/g, '\n');

        expect(css).toContain(
            '.tb-open-shell.tb-radial > .tb-slot-memenu .tb-memenu-avatar {\n    left: 0;\n    top: 0;\n    width: 92px;\n    height: 92px;\n    overflow: hidden;\n    border-radius: var(--ui-radius-pill);\n}'
        );
        expect(css).toContain('.tb-open-shell.tb-radial > .tb-slot-memenu {\n    z-index: 2;');
    });

    it('lets notification counters overhang the spheres instead of clipping them', () => {
        const css = readSource('src/css/theme/FlatChrome.css').replace(/\r\n/g, '\n');

        expect(css).toContain('.tb-open-shell.tb-radial > .tb-slot-memenu {\n    z-index: 2;');
        expect(css).toMatch(/\.tb-open-shell\.tb-radial > \.tb-slot-memenu \{[^}]*overflow: visible;/);
        expect(css).toContain('.tb-open-shell.tb-radial > .tb-slot > .layout-item-count {\n    top: -3px;\n    right: -3px;\n}');
        expect(css).toContain('.tb-slot-memenu {\n    overflow: hidden;\n    border-radius: var(--ui-radius-pill);');
    });
});
