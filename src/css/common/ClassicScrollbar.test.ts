import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('interface scrollbar theme', () => {
    const cssRoot = join(process.cwd(), 'src');

    const cssFiles = (directory: string): string[] =>
        readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
            const path = join(directory, entry.name);

            if (entry.isDirectory()) return cssFiles(path);

            return entry.isFile() && entry.name.endsWith('.css') ? [path] : [];
        });

    it('is enabled globally with compact control dimensions', () => {
        const entry = readFileSync(join(process.cwd(), 'src/index.tsx'), 'utf8');
        const css = readFileSync(join(process.cwd(), 'src/css/common/ClassicScrollbar.css'), 'utf8');
        const rootRule = css.match(/\.has-classic-scrollbar\s*\{([^}]+)\}/)?.[1] ?? '';
        const scrollbar = css.match(/\.has-classic-scrollbar \*::\-webkit-scrollbar,([\s\S]*?)\{([^}]+)\}/)?.[2] ?? '';
        const thumb = css.match(/\.has-classic-scrollbar \*::\-webkit-scrollbar-thumb:vertical,([\s\S]*?)\{([^}]+)\}/)?.[2] ?? '';
        const upButton = css.match(/\.has-classic-scrollbar \*::\-webkit-scrollbar-button:single-button:vertical:decrement,([\s\S]*?)\{([^}]+)\}/)?.[2] ?? '';

        expect(entry).toContain("document.documentElement.classList.add('has-classic-scrollbar')");
        expect(rootRule).toContain('scrollbar-color: auto');
        expect(css).toMatch(/@supports not selector\(::\-webkit-scrollbar\)[\s\S]*scrollbar-color:\s*#d9d9d9 #bdbbb3/);
        expect(scrollbar).toContain('width: 17px');
        expect(scrollbar).toContain('height: 17px');
        expect(thumb).toContain('min-height: 12px');
        expect(upButton).toContain('width: 17px');
        expect(upButton).toContain('height: 16px');
    });

    it('paints the flat rail and pill on every scroll container', () => {
        const flat = readFileSync(join(process.cwd(), 'src/css/theme/FlatScrollbar.css'), 'utf8');
        const bar = flat.match(/\.has-classic-scrollbar \*::-webkit-scrollbar \{([^}]+)\}/)?.[1] ?? '';
        const rail = flat.match(/\.has-classic-scrollbar \*::-webkit-scrollbar-track:horizontal \{([^}]+)\}/)?.[1] ?? '';
        const thumb = flat.match(/\.has-classic-scrollbar \*::-webkit-scrollbar-thumb:horizontal \{([^}]+)\}/)?.[1] ?? '';
        const hover = flat.match(/\.has-classic-scrollbar \*::-webkit-scrollbar-thumb:horizontal:hover \{([^}]+)\}/)?.[1] ?? '';
        const buttons = flat.match(/\.has-classic-scrollbar \*::-webkit-scrollbar-button:single-button:horizontal:increment \{([^}]+)\}/)?.[1] ?? '';
        const drawnRail = flat.match(/\.nitro-classic-scrollbar-track::before \{([^}]+)\}/)?.[1] ?? '';
        const drawnThumb = flat.match(/\.nitro-classic-scrollbar-thumb \{([^}]+)\}/)?.[1] ?? '';
        const drawnButtons = flat.match(/\.nitro-classic-scrollbar-button \{([^}]+)\}/)?.[1] ?? '';

        /* Chromium honours ::-webkit-scrollbar only while scrollbar-width and
           scrollbar-color stay auto, so the standard properties may only appear
           inside the Firefox @supports block. */
        expect(flat).toMatch(/@supports not selector\(::-webkit-scrollbar\) \{[\s\S]*scrollbar-width: thin !important;[\s\S]*\n\}/);
        expect(flat.replace(/@supports not selector\(::-webkit-scrollbar\) \{[\s\S]*?\n\}\n/, '')).not.toMatch(/scrollbar-(?:width|color):/);
        expect(bar).toContain('width: var(--flat-scrollbar-size) !important');
        expect(rail).toContain('background-color: var(--flat-scrollbar-rail) !important');
        expect(rail).toContain('background-clip: padding-box !important');
        expect(thumb).toContain('border-radius: var(--ui-radius-pill) !important');
        expect(thumb).toContain('background-clip: padding-box !important');
        expect(hover).toContain('background-color: var(--flat-scrollbar-thumb-hover) !important');
        expect(buttons).toContain('display: none !important');
        expect(drawnRail).toContain('background: var(--flat-scrollbar-rail)');
        expect(drawnThumb).toContain('background-clip: padding-box');
        expect(drawnButtons).toContain('display: none');
    });

    it('is the final interface stylesheet and has no competing global scrollbar theme', () => {
        const entry = readFileSync(join(process.cwd(), 'src/index.tsx'), 'utf8');
        const skin = readFileSync(join(process.cwd(), 'src/css/habbo/HabboSkin.css'), 'utf8');
        const stylesheetImports = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheetImports.at(-2)).toBe('./css/common/ClassicScrollbar.css');
        expect(stylesheetImports.at(-1)).toBe('./css/theme/FlatScrollbar.css');
        expect(skin).not.toContain('::-webkit-scrollbar');
    });

    it('keeps native scrollbar theming to the classic base and its flat override', () => {
        const themePaths = [join(cssRoot, 'css/common/ClassicScrollbar.css'), join(cssRoot, 'css/theme/FlatScrollbar.css')];
        const competingFiles = cssFiles(cssRoot)
            .filter((path) => !themePaths.includes(path))
            .filter((path) => {
                const css = readFileSync(path, 'utf8');
                const webkitRules = [...css.matchAll(/::\-webkit-scrollbar[^\{]*\{([^}]*)\}/g)];
                const hasVisibleWebkitTheme = webkitRules.some(([, declarations]) => {
                    const normalized = declarations.replace(/\/\*[\s\S]*?\*\//g, '').trim();

                    if (/display\s*:\s*none/i.test(normalized)) return false;
                    if (/(?:width|height)\s*:\s*0(?:px|rem|em|%)?\b/i.test(normalized)) return false;

                    return /(?:background|border|box-shadow|width|height)\s*:/i.test(normalized);
                });
                const hasVisibleFirefoxTheme = /scrollbar-color\s*:|scrollbar-width\s*:\s*(?:auto|thin)/i.test(css);

                return hasVisibleWebkitTheme || hasVisibleFirefoxTheme;
            })
            .map((path) => path.slice(cssRoot.length + 1).replaceAll('\\', '/'));

        expect(competingFiles).toEqual([]);
    });

    it('keeps hidden-scrollbar exceptions centralized and limited to custom controls', () => {
        const allowedFiles = new Set([
            'css/common/ClassicScrollbar.css',
            'css/theme/FlatScrollbar.css',
            'css/toolbar/ToolBar.css',
            'css/camera/CameraWidget.css',
            // The phone screens scroll like a phone: stories strip, feed, comments, grid, search results.
            'css/theme/FlatGramPhone.css',
            // Touch strips with their own fade and arrows: the sheet scroller and the tab row of a fullscreen window.
            'css/theme/FlatMobileSheet.css',
            // The phone catalog tab strip: a bar would take its height out of the fixed row, the strip has its own fade and arrows.
            'css/theme/FlatCatalog.css'
        ]);
        const filesWithHiddenNativeScrollbars = cssFiles(cssRoot)
            .filter((path) => {
                const relativePath = path.slice(cssRoot.length + 1).replaceAll('\\', '/');
                if (allowedFiles.has(relativePath)) return false;

                const css = readFileSync(path, 'utf8');
                const hidesFirefoxScrollbar = /scrollbar-width\s*:\s*none/i.test(css);
                // The lookbehind keeps border-width: 0 and min-height: 0 from reading as a zero-size bar.
                const hidesWebkitScrollbar = [...css.matchAll(/::\-webkit-scrollbar[^\{]*\{([^}]*)\}/g)].some(([, declarations]) =>
                    /display\s*:\s*none|(?<![\w-])(?:width|height)\s*:\s*0(?:px|rem|em|%)?\b/i.test(declarations)
                );

                return hidesFirefoxScrollbar || hidesWebkitScrollbar;
            })
            .map((path) => path.slice(cssRoot.length + 1).replaceAll('\\', '/'));

        expect(filesWithHiddenNativeScrollbars).toEqual([]);
    });
});
