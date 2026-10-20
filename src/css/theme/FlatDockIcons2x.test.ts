import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The radial dock is zoomed on tall viewports, so its 1x AIR sprites would be
 * upsampled by a non-integer factor. The generated sheet swaps each of them for
 * a 2x nearest-neighbour copy drawn at the 1x size, so the zoom downsamples.
 */
describe('flat dock 2x icons', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatDockIcons2x.css');
    const icons = read('src/css/icons/icons.css');
    const toolbar = read('src/components/toolbar/ToolbarView.tsx');
    const entry = read('src/index.tsx');
    const pngSize = (path: string) => {
        const png = readFileSync(join(process.cwd(), path));
        expect(png.subarray(12, 16).toString('latin1')).toBe('IHDR');
        return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
    };
    const rules = [...css.matchAll(/\n(\.[^{]+) \{([^}]+)\}/g)].map((match) => ({ selector: match[1], body: match[2] }));

    it('loads after the AIR icon sheet and the dock chrome it refines', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatDockIcons2x.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/icons/icons.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatChrome.css'));
    });

    it('only touches sprites inside the radial dock', () => {
        expect(rules.length).toBeGreaterThan(0);
        for (const { selector } of rules) expect(selector).toMatch(/^\.tb-open-shell\.tb-radial > \.tb-slot \.icon-[a-z-]+$/);
    });

    it('ships every bitmap exactly doubled and draws it at the 1x size', () => {
        for (const { selector, body } of rules) {
            const rel = body.match(/toolbar-2x\/([^']+)'/)?.[1];
            const [, width, height] = body.match(/background-size: (\d+)px (\d+)px/) ?? [];
            const source = pngSize(`src/assets/images/toolbar/${rel}`);
            const doubled = pngSize(`src/assets/images/toolbar-2x/${rel}`);

            expect(source, selector).toEqual({ width: Number(width), height: Number(height) });
            expect(doubled, selector).toEqual({ width: source.width * 2, height: source.height * 2 });
        }
    });

    it('covers every PNG icon the toolbar draws at its natural 1x size', () => {
        const dockIcons = new Set([...toolbar.matchAll(/<ToolbarItemView icon="([a-z-]+)"/g)].map((match) => match[1]));
        dockIcons.add('me-profile');
        const covered = new Set(rules.map(({ selector }) => selector.match(/\.icon-([a-z-]+)$/)[1]));

        for (const icon of dockIcons) {
            const declaration = icons.match(new RegExp(`\\.nitro-icon\\.icon-${icon} \\{([^}]*)\\}`))?.[1] ?? '';
            const declared = declaration.match(/url\("([^"]+)"\)/)?.[1];
            if (!declared?.endsWith('.png') || declaration.includes('background-size')) continue;

            expect(covered.has(icon), icon).toBe(true);
            expect(rules.find(({ selector }) => selector.endsWith(`.icon-${icon}`)).body).toContain(declared.replace('/toolbar/', '/toolbar-2x/'));
        }
    });
});
