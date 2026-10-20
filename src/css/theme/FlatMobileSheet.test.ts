import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'FlatMobileSheet.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const touchBlock = css.slice(css.indexOf('@media (pointer: coarse), (hover: none)'));

describe('flat mobile sheet', () => {
    it('only touches the shared chrome inside the coarse-pointer media query', () => {
        const desktopPart = css.slice(0, css.indexOf('@media (pointer: coarse), (hover: none)'));
        const selectors = desktopPart.match(/^[.#a-z][^{\n]*(?=\s*\{)/gim) ?? [];

        expect(selectors.length).toBeGreaterThan(5);
        for (const selector of selectors) expect(selector.trim()).toMatch(/^\.mobile-sheet(__|\b)/);
    });

    it('shrinks the purse arc and hides the friends dock on touch', () => {
        expect(touchBlock).toMatch(/\.purse-arc\s*\{[^}]*zoom:\s*0\.\d+/);
        expect(touchBlock).toMatch(/\.nitro-card:not\(\.nitro-alert\)\) \.client-controls,[^{]*\{\s*display: none/);
        expect(touchBlock).toMatch(/\.friends-dock\s*\{[^}]*display:\s*none/);
    });

    it('drops the infostand to just above the chat frame once the sphere is gone', () => {
        // ToolbarView: chatFrameStyle bottom = 34px (+ keyboard inset) on touch; the chat pill is 48px tall.
        expect(touchBlock).toMatch(/\.nitro-infostand-dock\s*\{[^}]*bottom:\s*calc\(34px \+ 48px \+ 6px\)/);
    });

    it('makes windows fullscreen but leaves alerts alone', () => {
        expect(touchBlock).toMatch(/\.draggable-window:has\(> \.nitro-card:not\(\.nitro-alert\)\)\s*\{[^}]*inset:\s*0 !important/);
        // ...except while useWindowFitZoom measures it, or a 720px editor on a 430px screen
        // would read as the viewport and never be zoomed down.
        expect(touchBlock).toMatch(/\.draggable-window > \.nitro-card:not\(\.nitro-alert\):not\(\.nitro-card-measuring\)\s*\{[^}]*height:\s*100% !important/);
    });

    it('is solid from the panel edge and only fades in the strip above it', () => {
        const before = css.slice(css.indexOf('.mobile-sheet__panel::before'));
        const background = before.match(/background:\s*linear-gradient\(([^;]*)\);/)?.[1] ?? '';

        expect(background).toMatch(/^\s*180deg,\s*transparent 0,/);
        expect(background).toMatch(/var\(--mobile-sheet-ink\) var\(--mobile-sheet-fade\)\s*$/);
    });

    it('closes with the windows\' X, pinned to the panel corner in both orientations', () => {
        const close = css.match(/\.mobile-sheet__close\s*\{[^}]*\}/)?.[0] ?? '';

        expect(close).toContain('position: absolute');
        expect(close).toContain('right: 16px');
        expect(close).toContain('width: var(--ui-close-size)');
        expect(close).toContain('background: var(--ui-close-fill)');
        expect(close).toContain('box-shadow: var(--ui-close-shadow)');
        expect(css).toMatch(/\.mobile-sheet__close::after\s*\{[^}]*transform:\s*rotate\(-45deg\)/);
        // Portrait: the X shares the card's name row, so the score steps aside; landscape: the tab row does.
        expect(css).toMatch(/\.mobile-sheet__profile-score\s*\{[^}]*margin-right:\s*calc\(var\(--ui-close-size\) \+ 8px\)/);
        expect(css.slice(css.indexOf('@media (orientation: landscape)'))).toMatch(/\.mobile-sheet__header\s*\{[^}]*padding-right:\s*calc\(16px \+ var\(--ui-close-size\) \+ 8px\)/);
        expect(touchBlock).toMatch(/\.mobile-sheet\s*\{[^}]*--ui-close-size:\s*40px/);
    });

    it('lays the profile card beside the tabs in landscape', () => {
        expect(css).toMatch(/\.mobile-sheet__profile\s*\{[^}]*grid-template-areas/);
        expect(css.slice(css.indexOf('@media (orientation: landscape)'))).toMatch(/\.mobile-sheet__panel\s*\{[^}]*flex-direction:\s*row/);
    });

    it('shows the figure at its native size and keeps badges whole inside the discs', () => {
        expect(css).toMatch(/\.mobile-sheet__profile-avatar\s*\{[^}]*width:\s*90px;[^}]*height:\s*130px/);
        expect(css).toMatch(/\.mobile-sheet__profile-avatar \.avatar-image\s*\{[^}]*background-size:\s*auto/);
        expect(css).toMatch(/\.mobile-sheet__profile-badge\s*\{[^}]*min-width:\s*44px/);
        expect(css).not.toMatch(/\.mobile-sheet__profile-badge\s*\{[^}]*overflow:\s*hidden/);
        expect(css).toMatch(/\.mobile-sheet__profile-badge > \*\s*\{[^}]*position:\s*absolute;[^}]*max-width:\s*calc\(100% - 4px\);[^}]*background-size:\s*contain/);
    });

    it('leaves the pear phones to DraggableWindow, which re-centres them once the zoom lands, so they stay draggable', () => {
        expect(touchBlock).not.toMatch(/\.draggable-window:has\(> \.nitro-camera-phone\)/);
    });

    it('lets the inventory preview give way to the item name and the place button', () => {
        expect(touchBlock).toMatch(/\.nitro-inventory-window \.nitro-inventory-preview-stage\s*\{[^}]*flex:\s*1 1 0px;[^}]*overflow:\s*hidden/);
        // Cropped about the middle: RoomPreviewer.visibleCanvasHeight is the centred band.
        expect(touchBlock).toMatch(/\.nitro-inventory-preview-stage \.shadow-room-previewer\s*\{[^}]*top:\s*50%;[^}]*transform:\s*translateY\(-50%\)/);
        expect(touchBlock).toMatch(/\.nitro-inventory-window \.nitro-inventory-preview-copy\s*\{[^}]*flex:\s*0 0 auto/);
    });

    it('gives every friend a tappable head and the dock\'s three icon actions, the invite unfolding under the row', () => {
        expect(css).toMatch(/\.mobile-sheet__friend\s*\{[^}]*flex-wrap:\s*wrap/);
        expect(css).toMatch(/\.mobile-sheet__friend-head\s*\{[^}]*padding:\s*0;[^}]*border:\s*0/);
        expect(css).toMatch(/\.mobile-sheet__friend-act\s*\{[^}]*width:\s*34px;[^}]*height:\s*34px/);
        expect(css).toMatch(/\.mobile-sheet__friend-act:disabled\s*\{[^}]*opacity/);
        expect(css).toMatch(/\.mobile-sheet__friend-invite\s*\{[^}]*flex:\s*1 0 100%/);
    });

    it('uses theme tokens, never raw colours', () => {
        expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(css).not.toMatch(/--ui-primary/);
    });
});
