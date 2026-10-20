import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const catalogCss = readFileSync(resolve(process.cwd(), 'src/css/catalog/CatalogView.css'), 'utf8');
const experienceCss = readFileSync(resolve(process.cwd(), 'src/css/catalog/CatalogExperience.css'), 'utf8');

afterEach(() => {
    document.body.replaceChildren();
    document.head.replaceChildren();
});

describe('responsive catalog item grid', () => {
    it('uses the selected tile width to add columns when the catalog expands', () => {
        const stylesheet = document.createElement('style');
        const grid = document.createElement('div');

        stylesheet.textContent = `${catalogCss}\n${experienceCss}`;
        grid.className = 'nitro-catalog-grid nitro-catalog-grid-density-standard';
        document.head.append(stylesheet);
        document.body.append(grid);

        const style = getComputedStyle(grid);

        expect(style.getPropertyValue('--nitro-grid-column-min-width').trim()).toBe('53px');
        expect(style.gridTemplateColumns.replaceAll(' ', '')).toBe('repeat(var(--nitro-air-column-count,6),53px)');
    });

    it('keeps the last column clear of the visible classic scrollbar', () => {
        const stylesheet = document.createElement('style');
        const scrollArea = document.createElement('div');
        const viewport = document.createElement('div');
        const scrollbar = document.createElement('div');

        stylesheet.textContent = `${catalogCss}\n${experienceCss}`;
        scrollArea.className = 'nitro-classic-scroll-area nitro-catalog-item-grid-scroll-area';
        viewport.className = 'nitro-classic-scroll-area-viewport';
        scrollbar.className = 'nitro-classic-scrollbar';
        scrollbar.dataset.visible = 'true';
        scrollArea.append(viewport, scrollbar);
        document.head.append(stylesheet);
        document.body.append(scrollArea);

        expect(getComputedStyle(viewport).paddingRight).toBe('17px');
    });

    it('keeps virtualized catalog columns clear of the visible classic scrollbar', () => {
        const stylesheet = document.createElement('style');
        const virtualGrid = document.createElement('div');
        const scrollArea = document.createElement('div');
        const viewport = document.createElement('div');
        const scrollbar = document.createElement('div');

        stylesheet.textContent = `${catalogCss}\n${experienceCss}`;
        virtualGrid.className = 'nitro-catalog-grid-virtual';
        scrollArea.className = 'nitro-classic-scroll-area';
        viewport.className = 'nitro-classic-scroll-area-viewport';
        scrollbar.className = 'nitro-classic-scrollbar';
        scrollbar.dataset.visible = 'true';
        scrollArea.append(viewport, scrollbar);
        virtualGrid.append(scrollArea);
        document.head.append(stylesheet);
        document.body.append(virtualGrid);

        expect(getComputedStyle(viewport).paddingRight).toBe('17px');
    });

    it('keeps auto-fill active at the compact catalog breakpoint', () => {
        const compactRule =
            catalogCss.match(/@media \(max-width: 640px\)[\s\S]*?\.nitro-catalog-grid:not\(\.nitro-catalog-grid-density-standard\)\s*\{([^}]*)\}/)?.[1] ?? '';

        expect(compactRule.replaceAll(' ', '')).toContain('grid-template-columns:repeat(auto-fill,minmax(var(--nitro-grid-column-min-width,47px),1fr))');
        expect(compactRule).not.toContain('--nitro-air-column-count');
    });

    it('stacks the tree above the page only on portrait phones', () => {
        const mediaBlock = (query: string) => {
            const start = catalogCss.indexOf(query);

            return start === -1 ? '' : catalogCss.slice(start, catalogCss.indexOf('\n}', start));
        };
        const stacked = mediaBlock('@media (max-width: 640px) {');
        const landscape = mediaBlock('@media (orientation: landscape) and (max-height: 520px) and (min-width: 641px) {');

        expect(stacked).toMatch(/\.nitro-catalog-stage,\s*\.nitro-catalog-stage\.is-navigation-hidden \{[^}]*flex-direction: column/);
        expect(landscape).not.toContain('.nitro-catalog-stage');
        expect(landscape).not.toContain('.nitro-catalog-sidebar');
        expect(landscape).toMatch(/\.nitro-catalog-layout-container \{[^}]*overflow-y: auto/);
    });

    it('lets fixed-coordinate offer templates expose the full catalog width to auto-fill', () => {
        const stylesheet = document.createElement('style');
        const layout = document.createElement('div');
        const preview = document.createElement('div');
        const grid = document.createElement('div');
        const purchase = document.createElement('div');

        stylesheet.textContent = `${catalogCss}\n${experienceCss}`;
        layout.className = 'nitro-catalog-pet-customization-layout';
        preview.className = 'nitro-catalog-pet-customization-preview';
        grid.className = 'nitro-catalog-pet-customization-grid';
        purchase.className = 'nitro-catalog-pet-customization-purchase';
        layout.append(preview, grid, purchase);
        document.head.append(stylesheet);
        document.body.append(layout);

        expect(getComputedStyle(layout).width).toBe('100%');
        expect(getComputedStyle(preview).width).toBe('100%');
        expect(getComputedStyle(grid).width).toBe('100%');
        expect(getComputedStyle(purchase).width).toBe('100%');
    });
});
