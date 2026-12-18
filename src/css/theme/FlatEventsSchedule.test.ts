import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The events schedule is a .ui-flat window: panes, pills, notes and fields come
 * from FlatForms.css. Its own sheet lays the bands out and paints the hour cards.
 */
describe('flat events schedule', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatEventsSchedule.css');
    const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const entry = read('src/index.tsx');
    const view = read('src/components/events-schedule/EventsScheduleView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('is loaded after the shared forms sheet it builds on', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets).toContain('./css/theme/FlatEventsSchedule.css');
        expect(stylesheets.indexOf('./css/theme/FlatEventsSchedule.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatForms.css'));
    });

    it('touches nothing outside .events-schedule', () => {
        const selectors = code.match(/^[^\s@}][^{]*\{/gm) ?? [];

        expect(selectors.length).toBeGreaterThan(20);
        for (const selector of selectors) expect(selector).toMatch(/^\.events-schedule/);
    });

    it('takes every colour from the theme, so it follows light and dark', () => {
        expect(code).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(code).not.toMatch(/\brgba?\(/);
        expect(rule('.events-schedule')).toContain('--events-mark: var(--ui-accent);');
        expect(rule('.events-schedule .events-schedule__chip')).toContain('background: var(--ui-accent-soft);');
        expect(rule('.events-schedule .events-schedule__chip')).toContain('color: var(--ui-accent-soft-text);');
    });

    it('opens as a flat window made of shared panes', () => {
        expect(view).toContain('className="events-schedule ui-flat ');
        expect(view.match(/className=[^>]*ui-pane events-schedule__/g)).toHaveLength(4);
        expect(view).not.toMatch(/(bg|border|text)-\[#/);
    });

    it('lays a band out as a row: copy on the left, action on the right', () => {
        const band = rule('.events-schedule .events-schedule__band');

        expect(band).toContain('flex-direction: row;');
        expect(band).toContain('justify-content: space-between;');
        expect(rule('.events-schedule .events-schedule__band--live')).toContain('var(--ui-success)');
    });

    it('scrolls the hour cards sideways, six in view, without a scrollbar', () => {
        const slots = rule('.events-schedule .events-schedule__slots');

        expect(slots).toContain('overflow-x: auto;');
        expect(slots).toContain('overflow-y: hidden;');
        expect(slots).toContain('scrollbar-width: none;');
        expect(rule('.events-schedule .events-schedule__slot')).toContain('flex: 0 0 max(72px, calc((100% - 40px) / 6));');
    });

    it('paints the cards and the strip arrows like the fields of the forms sheet', () => {
        for (const part of ['.events-schedule .events-schedule__slot', '.events-schedule .events-schedule__scroll']) {
            expect(rule(part)).toContain('border-radius: var(--ui-form-radius);');
            expect(rule(part)).toContain('background: var(--ui-surface);');
            expect(rule(part)).toContain('box-shadow: var(--ui-form-rim), var(--ui-form-lift);');
        }
    });

    it('draws a free hour as a circle', () => {
        const ghost = rule('.events-schedule .events-schedule__slot-ghost');

        expect(ghost.match(/\bwidth: (\d+px);/)?.[1]).toBe(ghost.match(/\bheight: (\d+px);/)?.[1]);
        expect(ghost).toContain('border-radius: 50%;');
    });

    it('leaves the title to the shared brand header', () => {
        expect(code).not.toMatch(/nitro-card-(title|header)/);
        expect(view).toContain('className="ui-brand__title"');
    });

    it('marks the selected hour and the booked dot with the accent colour, a booked card with the success one', () => {
        expect(rule('.events-schedule .events-schedule__slot.is-selected')).toContain('inset 0 0 0 2px var(--events-mark)');
        expect(rule('.events-schedule .events-schedule__slot-dot')).toContain('background: var(--events-mark);');
        expect(rule('.events-schedule .events-schedule__slot--booked')).toContain('var(--ui-success)');
    });
});
