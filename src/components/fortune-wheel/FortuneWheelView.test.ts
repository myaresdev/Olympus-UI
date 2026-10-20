import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('FortuneWheelView', () => {
    const source = read('src/components/fortune-wheel/FortuneWheelView.tsx');
    const css = read('src/css/fortune-wheel/FortuneWheelView.css');

    it('uses the flat vocabulary instead of hard-coded button colours', () => {
        expect(source).toContain('ui-flat ui-flat--forms wheel-card');
        expect(source).toContain('className="ui-pill ui-pill--accent" disabled={!canSpin}');
        expect(source).toContain('ui-pane wheel-winners');
        expect(source).toContain('ui-row wheel-winners__row');
        expect(source).not.toMatch(/bg-\[#[0-9a-f]{6}\]/);
        expect(source).not.toMatch(/\b(Column|Flex|Text)\b/);
    });

    it('paints the wheel with theme tokens and keeps the --wheel-* overrides', () => {
        expect(source).toContain("'var(--wheel-rim, var(--ui-accent, #ffc638))'");
        expect(source).toContain("'var(--wheel-slice-2, var(--ui-accent-soft, #feedbc))'");
        expect(css).toMatch(/\.wheel-disc \{[^}]*border: 10px solid var\(--ui-accent\)/);
        expect(css).toMatch(/\.wheel-winners__list \{[^}]*overflow-y: auto/);
    });

    it('fills the winners pane and keeps the avatar inside its 40px clip', () => {
        // The list grows to the pane instead of a fixed height that stops short of its bottom.
        expect(css).toMatch(/\.wheel-winners__list \{[^}]*flex: 1 1 0px/);
        expect(css).not.toMatch(/\.wheel-winners__list \{[^}]*[^-]height: \d+px/);
        // Unlayered override of the 90x130 .avatar-image box.
        expect(css).toMatch(/\.wheel-winners__avatar \.avatar-image\.compact-head \{[^}]*width: 100%/);
    });

    it('declares the floor useWindowFitZoom reads so the touch fullscreen stays at zoom 1', () => {
        expect(css).toMatch(/\.wheel-card \{[^}]*min-height: 480px/);
        expect(source).toContain('className="wheel-body"');
        expect(css).toMatch(/\.wheel-body \{[^}]*flex: 1 1 auto/);
    });

    it('scales the wheel to the height left beside the winners instead of sliding under the pills', () => {
        // Sideways phone: the stage is as tall as the screen, the host must not shrink and the
        // scale has to come from the height budget, not only the width.
        expect(source).toContain('budget / WHEEL_SIZE');
        expect(source).toContain("WHEEL_ROW_LAYOUT = '(min-width: 640px)'");
        expect(css).toMatch(/\.wheel-host \{[^}]*flex: 0 0 auto/);
    });

    it('blows the slice icons up on touch so they read at phone size', () => {
        expect(source).toContain("TOUCH_LAYOUT = '(pointer: coarse), (hover: none)'");
        expect(source).toContain('TOUCH_ICON_BOOST / scale');
        expect(source).toContain('style={{ transform: `scale(${iconScale})` }}');
    });

    it('ships the settings texts in Italian, not the Portuguese the file came with', () => {
        const it_ = read('public/configuration/UITexts_it.jsonc.example');
        expect(it_).toContain('"wheel.settings": "Impostazioni"');
        expect(it_).toContain('"wheel.settings.empty"');
        expect(it_).not.toMatch(/Configura[çc][aã]o|Configura[çc][õo]es|Roleta/);
    });
});
