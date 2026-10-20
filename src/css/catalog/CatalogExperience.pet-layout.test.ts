import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('catalog pet layout', () => {
    const readSource = (relativePath: string) => readFileSync(join(process.cwd(), relativePath), 'utf8');

    it('previews the pet on the shared offer stage instead of a body of its own', () => {
        const layout = readSource('src/components/catalog/views/page/layout/pets/CatalogLayoutPetView.tsx');
        const css = readSource('src/css/catalog/CatalogExperience.css');
        const editorRule = css.match(/\.nitro-catalog-pet-editor\s*\{([^}]+)\}/)?.[1] ?? '';

        expect(layout).toContain('nitro-catalog-default-layout nitro-catalog-pet-layout');
        expect(layout).toMatch(/nitro-catalog-offer-preview[\s\S]*nitro-catalog-pet-preview-image/);
        // The buy button belongs to the layout's own purchase row, as on every other
        // page - it used to be a 30px slot pinned inside the editor.
        expect(layout).toMatch(/nitro-catalog-purchase-row[\s\S]*nitro-catalog-standard-buy-button/);
        expect(css).not.toContain('.nitro-catalog-pet-preview {');
        expect(css).not.toContain('.nitro-catalog-pet-purchase-row {');
        // A full-size layer over the body is what made every field absolute.
        expect(editorRule).not.toContain('position: absolute');
        expect(editorRule).toContain('overflow-y: auto');
    });

    it('writes in white boxes over the glass instead of in the muted field fill', () => {
        const flat = readSource('src/css/theme/FlatCatalog.css');
        const fields =
            flat.match(
                /\.nitro-catalog-window \.nitro-catalog-trophy-inscription,\s*\.nitro-catalog-window \.nitro-catalog-pet-name-field input \{([^}]+)\}/
            )?.[1] ?? '';
        const swatches = flat.match(/\.nitro-catalog-window \.nitro-catalog-pet-color-grid \{([^}]+)\}/)?.[1] ?? '';

        // FlatInterior.css fills them with ink at 5%, which left the text sitting
        // on the room behind the window.
        expect(fields).toContain('background: color-mix(in srgb, var(--ui-paper) 88%, transparent) !important');
        expect(swatches).toContain('background: color-mix(in srgb, var(--ui-paper) 50%, transparent)');
        // The shell is already blurred at 34px: a second filter here would blur
        // its own flat gradient and nothing else.
        expect(swatches).not.toContain('backdrop-filter');
    });

    it('captions the fields above them in the muted ink instead of the classic black', () => {
        const flat = readSource('src/css/theme/FlatCatalog.css');
        const css = readSource('src/css/catalog/CatalogExperience.css');
        const captions =
            flat.match(/\.nitro-catalog-window \.nitro-catalog-pet-field > span,[\s\S]*?\{([^}]+)\}/)?.[1] ?? '';
        const viewport = flat.match(/\.nitro-catalog-pet-color-grid \.nitro-classic-scroll-area-viewport \{([^}]+)\}/)?.[1] ?? '';

        expect(captions).toContain('color: var(--ui-text-muted)');
        expect(captions).toContain('text-transform: uppercase');
        // The classic layout drew the colour caption under its swatches.
        expect(css).not.toMatch(/nitro-catalog-pet-field > span \{\s*order:/);
        // A 5px inset inside a rounded, clipping box cut the first swatch.
        expect(viewport).toContain('padding: 8px 22px 8px 8px');
    });
});
