import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The catalog window widens itself to fit however many root categories the hotel publishes,
 * between an 830px floor - the width the header search plus the six-column grid need - and a
 * 1040px ceiling. Two things have to hold for that
 * to actually keep every category reachable, and neither is visible from a unit test of the
 * hook alone - jsdom has no layout, so the measurement it does returns zero.
 */
describe('catalog tab strip', () => {
    const hook = readFileSync(join(process.cwd(), 'src/components/catalog/useCatalogWindowWidth.ts'), 'utf8');
    const stylesheet = readFileSync(join(process.cwd(), 'src/css/catalog/CatalogView.css'), 'utf8');

    it('sizes the window from the tabs, from an 830px floor up to a ceiling', () => {
        expect(hook).toContain('CATALOG_WINDOW_BASE_WIDTH = 830');
        expect(hook).toContain('CATALOG_WINDOW_MAX_WIDTH = 1040');
        expect(hook).toContain('measureCatalogTabStripWidth');
        // scrollWidth grows with the window it is used to size, so reading it feeds back into
        // itself. The comment naming that trap may stay; the call may not.
        const code = hook.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '');

        expect(code).not.toContain('scrollWidth');
    });

    it('opens at its natural size and leaves the corner handle free to change it', () => {
        const start = stylesheet.indexOf('.nitro-catalog-window {');
        const base = stylesheet.slice(start, stylesheet.indexOf('}', start));

        // The window used to clamp itself to `calc(100vh - 24px)`, so on a 1920x1080 laptop
        // at 150% the body was squashed. NitroCardView now measures the natural size and
        // applies `zoom`, which only works if nothing here hides that size.
        expect(base).toContain('height: var(--nitro-catalog-window-height, 635px);');
        expect(base).not.toContain('100vh');
        // `resize` writes the dragged size inline; an !important size or a max-width would
        // win over it and the handle would do nothing. The tab strip stays the width floor.
        expect(base).not.toContain('!important');
        expect(base).not.toContain('max-width');
        expect(base).toContain('min-width: 560px;');
        // The drag wrapper is absolute and wraps the card, so it needs no size of its own.
        expect(stylesheet).not.toMatch(/\.draggable-window:has\(> \.nitro-catalog-window\) \{\s*width/);
        expect(hook).not.toContain('maxWidth');
        expect(hook).toContain("'--nitro-catalog-window-width'");
    });

    it('measures the tabs at their natural width, never at the width it is deciding', () => {
        // A tab that could shrink to fit the current window would report that squeezed width
        // back as the width the window should have.
        const base = stylesheet.slice(
            stylesheet.indexOf('.nitro-catalog-window .nitro-catalog-tabs-shell .nitro-card-tab-item {'),
            stylesheet.indexOf('.nitro-catalog-window .nitro-catalog-tabs-shell.is-condensed')
        );

        expect(base).toContain('flex-shrink: 0');
        expect(hook).toContain("classList.remove(CONDENSED_CLASS)");
        expect(hook).toContain("classList.add(CONDENSED_CLASS)");
    });

    it('lets the tabs condense only once the window cannot widen any further', () => {
        const condensed = stylesheet.slice(stylesheet.indexOf('.nitro-catalog-window .nitro-catalog-tabs-shell.is-condensed'));

        expect(condensed).toContain('flex-shrink: 1');
        // Shrunk down to its icon a tab is still a target; shrunk to nothing it is not.
        expect(condensed).toContain('min-width: 34px');
        expect(hook).toContain('needed > CATALOG_WINDOW_MAX_WIDTH || strip > shell.clientWidth');
        // Dragging the corner resizes the shell, not the tabs, so the shell has to be watched too.
        expect(hook).toContain('tabObserver.observe(shell);');
    });
});
