import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('catalog purchase confirmation stacking', () => {
    it('keeps the confirmation above the catalog window it belongs to', () => {
        const css = readFileSync(join(process.cwd(), 'src/css/catalog/CatalogExperience.css'), 'utf8');
        const rule = css.match(/\.draggable-window:has\(> \.nitro-catalog-purchase-confirm\)\s*\{([^}]+)\}/)?.[1] ?? '';

        // DraggableWindow re-stacks every window from z-index 400 on each mouse down, so a
        // click back on the catalog would otherwise bury the dialog. A stylesheet !important
        // beats that inline z-index; 480 stays under the game HUD (520+) and the toasts (1000).
        expect(rule).toContain('z-index: 480 !important');
    });
});
