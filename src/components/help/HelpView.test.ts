import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('HelpView', () => {
    it('keeps report steps in a fixed natural-width window (zoom clamps it, not the viewport)', () => {
        const source = readFileSync(join(process.cwd(), 'src/components/help/HelpView.tsx'), 'utf8');

        expect(source).toContain('w-[560px]');
        expect(source).not.toContain('calc(100vw');
        expect(source).not.toContain("${activeReport ? '' : ' w-");
    });

    it('draws the duck with browser filtering (nearest-neighbour is grainy on a fractional DPR)', () => {
        const css = readFileSync(join(process.cwd(), 'src/css/help/HelpView.css'), 'utf8');
        const duckRule = css.slice(css.indexOf('.nitro-help__duck {'), css.indexOf('}', css.indexOf('.nitro-help__duck {')));

        expect(duckRule).toContain('image-rendering: auto');
        expect(duckRule).not.toContain('pixelated');
    });

    it('uses flat pills in every report step instead of the legacy Button', () => {
        const steps = ['SelectReportedUserView', 'SelectReportedChatsView', 'SelectTopicView', 'DescribeReportView', 'ReportSummaryView'];

        for (const step of steps) {
            const source = readFileSync(join(process.cwd(), `src/components/help/views/${step}.tsx`), 'utf8');

            expect(source, step).not.toMatch(/\bButton\b/);
            expect(source, step).toContain('ui-pill');
        }
    });

    it('keeps the guide tool request window narrow and flat', () => {
        const view = readFileSync(join(process.cwd(), 'src/components/guide-tool/GuideToolView.tsx'), 'utf8');
        const createRequest = readFileSync(join(process.cwd(), 'src/components/guide-tool/views/GuideToolUserCreateRequestView.tsx'), 'utf8');

        expect(view).toContain('nitro-guide-tool ui-flat min-w-0 w-[380px]');
        expect(createRequest).not.toMatch(/\bButton\b/);
        expect(createRequest).toContain('ui-pill ui-pill--accent ui-pill--wide');
        expect(createRequest).toContain('help.cfh.input.min_length_hint');
    });
});
