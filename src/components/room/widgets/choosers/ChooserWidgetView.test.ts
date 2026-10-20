import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('ChooserWidgetView', () => {
    const source = read('src/components/room/widgets/choosers/ChooserWidgetView.tsx');

    it('draws the chooser with the flat vocabulary instead of the legacy Button/NitroInput', () => {
        expect(source).toContain('ui-flat ui-flat--forms nitro-chooser');
        expect(source).toContain('ui-input-wrap__icon');
        expect(source).toContain('ui-row ui-row--click nitro-chooser__item');
        expect(source).toContain('ui-pill ui-pill--accent ui-pill--wide');
        expect(source).not.toMatch(/\bButton\b/);
        expect(source).not.toContain('NitroInput');
        expect(source).not.toContain('form-control');
    });

    it('marks selected rows active and shows the owner as a description', () => {
        expect(source).toContain("selected && 'is-active'");
        expect(source).toContain('ui-row__desc');
        expect(source).toContain("LocalizeText('generic.no_results_found')");
    });

    it('spaces virtualised rows with padding so the virtualizer measures them correctly', () => {
        const css = read('src/css/theme/FlatSmallWindows.css');

        expect(css).toMatch(/\.nitro-chooser__list \[data-index\] \{[^}]*padding/);
        expect(css).not.toMatch(/\.nitro-chooser__item \{[^}]*margin/);
    });

    it('no longer paints the selected furni grey', () => {
        const visualizer = read('src/api/room/widgets/ChooserSelectionVisualizer.ts');

        expect(visualizer).toContain('new ChooserSelectionFilter([0.7, 0.88, 0.95])');
    });
});
