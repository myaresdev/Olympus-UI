import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The moderation windows share one flat vocabulary in FlatModTools.css. Every
 * NitroCardView in the mod tools carries .nitro-mod-tools-window, every rule is
 * scoped under it, and the TSX carries no Tailwind colour or width utilities:
 * the size of a window is stated once, in CSS, where useWindowFitZoom reads it.
 */
describe('flat mod tools', () => {
    const root = process.cwd();
    const css = readFileSync(join(root, 'src/css/theme/FlatModTools.css'), 'utf8');
    const entry = readFileSync(join(root, 'src/index.tsx'), 'utf8');
    const indexCss = readFileSync(join(root, 'src/css/index.css'), 'utf8');

    const walk = (dir: string, out: string[] = []): string[] => {
        for (const name of readdirSync(dir)) {
            const full = join(dir, name);

            if (statSync(full).isDirectory()) walk(full, out);
            else if (/\.tsx$/.test(name)) out.push(full);
        }

        return out;
    };

    const views = walk(join(root, 'src/components/mod-tools')).map((file) => ({
        name: relative(root, file).replace(/\\/g, '/'),
        source: readFileSync(file, 'utf8')
    }));
    const windows = views.filter((view) => view.source.includes('<NitroCardView'));

    it('loads right after the room settings skin', () => {
        const imports = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const roomSettings = imports.indexOf('./css/theme/FlatRoomSettings.css');

        expect(roomSettings).toBeGreaterThan(-1);
        expect(imports[roomSettings + 1]).toBe('./css/theme/FlatModTools.css');
    });

    it('touches no window other than the mod tools', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/@media[^{]+\{/g, '')
            .replace(/@keyframes[^{]+\{[^}]*\}\s*\}/g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.length).toBeGreaterThan(50);
        expect(selectors.filter((selector) => !selector.includes('nitro-mod-tools'))).toEqual([]);
    });

    it('is the only stylesheet that paints the mod tools', () => {
        expect(indexCss).not.toContain('mod-tools');
    });

    it('marks every mod tools window and states its width once, in CSS', () => {
        expect(windows.length).toBe(11);

        for (const view of windows) {
            const shells = [...view.source.matchAll(/<NitroCardView\s+className="([^"]+)"/g)].map((match) => match[1]);

            expect(shells.length, view.name).toBeGreaterThan(0);

            for (const shell of shells) {
                const [own] = shell.split(' ');

                expect(shell, view.name).toContain('nitro-mod-tools-window');
                expect(css, view.name).toMatch(new RegExp(`\\.nitro-card-shell\\.${own} \\{ width: \\d+px; \\}`));
            }
        }
    });

    it('leaves colour and size to the stylesheet', () => {
        for (const view of views) {
            expect(view.source, view.name).not.toMatch(/\b(min-)?w-\[\d+px\]/);
            expect(view.source, view.name).not.toMatch(/\b(bg|text|border|from|ring)-(white|black|zinc|sky|amber|rose|emerald|orange|fuchsia)\b/);
            expect(view.source, view.name).not.toMatch(/\btext-\[\.\d+rem\]/);
            expect(view.source, view.name).not.toContain('calc(100vw');
        }
    });

    it('skins text fields only, so a checkbox stays a checkbox', () => {
        expect(css).toContain(".nitro-mod-tools-window :where(input:not([type='checkbox']):not([type='radio']), select, textarea)");
        expect(css).not.toContain('.nitro-mod-tools-window :where(input, select, textarea)');
    });

    it('lets a short screen scroll the body instead of clipping it', () => {
        expect(css).toContain('@media (max-width: 720px), (max-height: 600px)');
        expect(css).not.toMatch(/calc\(100d?v[wh]/);
    });

    it('reaches the palette through the theme tokens', () => {
        const declarations = css.replace(/\/\*[\s\S]*?\*\//g, '');

        for (const token of ['--ui-text', '--ui-text-muted', '--ui-font', '--ui-pill-fill', '--ui-pill-active-fill', '--ui-pane', '--ui-radius-pill', '--ui-primary', '--ui-success', '--ui-danger']) {
            expect(declarations).toContain(`var(${token})`);
        }
    });
});
