import { renderHook } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MEASURING_CLASS, measureWindowFitZoom, useWindowFitZoom } from './useWindowFitZoom';

describe('measureWindowFitZoom', () => {
    it('leaves a window at its own size on a monitor that fits it', () => {
        expect(measureWindowFitZoom(760, 580, 1920, 1000)).toBe(1);
        // Exactly the window plus its margin: still 1, never larger.
        expect(measureWindowFitZoom(760, 580, 776, 596)).toBe(1);
        expect(measureWindowFitZoom(830, 635, 2560, 1440)).toBe(1);
        // Exactly the viewport, as the fullscreen cards on touch measure: 1, not 0.96.
        expect(measureWindowFitZoom(1070, 488, 1070, 488)).toBe(1);
    });

    it('scales a window down to the height a laptop at 100% actually leaves', () => {
        // A 1920x1080 laptop at 150% is a 1280x720 viewport, and the browser chrome takes
        // around 160 of it. Two decimals, rounded down.
        expect(measureWindowFitZoom(760, 580, 1280, 560)).toBe(0.93);
        expect(measureWindowFitZoom(830, 635, 1280, 560)).toBe(0.85);
    });

    it('takes whichever side is tighter', () => {
        expect(measureWindowFitZoom(760, 580, 736, 1000)).toBe(0.94);
        expect(measureWindowFitZoom(760, 580, 736, 560)).toBe(0.93);
        expect(measureWindowFitZoom(760, 580, 556, 560)).toBe(0.71);
    });

    it('stops shrinking where the text would stop being readable', () => {
        // Below the floor the window clips rather than turn into a thumbnail.
        expect(measureWindowFitZoom(760, 580, 320, 480)).toBe(0.4);
        expect(measureWindowFitZoom(760, 580, 0, 0)).toBe(0.4);
        // A pear phone on a 384px screen held sideways still fits whole, and with the
        // browser bar showing (283px) it lands exactly on the floor.
        expect(measureWindowFitZoom(480, 671, 795, 384)).toBe(0.54);
        expect(measureWindowFitZoom(480, 671, 795, 283)).toBe(0.4);
    });

    it('reads an unmeasured window as fitting', () => {
        // jsdom, or a window not yet laid out: nothing to scale, nothing to guess.
        expect(measureWindowFitZoom(0, 0, 1280, 560)).toBe(1);
    });
});

describe('useWindowFitZoom', () => {
    // Like the browser: the rect is read with the zoom the component applied.
    const phone = (width: number, height: number) => {
        const element = document.createElement('div');

        element.getBoundingClientRect = () => {
            const zoom = Number(element.dataset.zoom || 1);

            return { width: width * zoom, height: height * zoom, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) };
        };

        return element;
    };

    const laptop = () => {
        Object.defineProperty(window, 'innerWidth', { value: 1277, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 560, configurable: true });
    };

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('measures a window that appears after mount once told it is mounted', () => {
        vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
        laptop();

        // The messenger stays mounted and renders the phone only when visible: the ref is empty
        // on the first pass, so the effect must run again when the phone shows up.
        const ref = { current: null as HTMLElement | null };
        const { result, rerender } = renderHook(({ mounted }) => {
            const zoom = useWindowFitZoom(ref, mounted);

            if (ref.current) ref.current.dataset.zoom = String(zoom);

            return zoom;
        }, { initialProps: { mounted: false } });

        expect(result.current).toBe(1);

        ref.current = phone(494, 685);
        rerender({ mounted: true });

        expect(result.current).toBe(measureWindowFitZoom(494, 685, 1277, 560));
        expect(result.current).toBeLessThan(1);
    });

    it('still fits a phone window on touch: only the cards are stretched by the sheet CSS', () => {
        vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('pointer: coarse') }));
        Object.defineProperty(window, 'innerWidth', { value: 932, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 430, configurable: true });

        const ref = { current: phone(480, 671) as HTMLElement | null };
        const { result } = renderHook(() => {
            const zoom = useWindowFitZoom(ref);

            ref.current.dataset.zoom = String(zoom);

            return zoom;
        });

        expect(result.current).toBe(measureWindowFitZoom(480, 671, 932, 430));
        expect(result.current).toBeLessThan(1);
    });

    it('fits a stretched window at the smallest size it declares, not the one it opens at', () => {
        vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
        Object.defineProperty(window, 'innerWidth', { value: 1070, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 488, configurable: true });

        // A fullscreen card: the viewport unless the measuring class lifts the stretch,
        // in which case its own 1240x720, working down to 720x580 (the avatar editor).
        // The hook reads the drawn size first to know whether the card is stretched at all.
        const element = document.createElement('div');
        const seen: boolean[] = [];

        element.style.minWidth = '720px';
        element.style.minHeight = '580px';

        element.getBoundingClientRect = () => {
            const measuring = element.classList.contains(MEASURING_CLASS);
            const zoom = Number(element.dataset.zoom || 1);

            seen.push(measuring);

            const [width, height] = measuring ? [1240 * zoom, 720 * zoom] : [1070, 488];

            return { width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) };
        };

        const ref = { current: element as HTMLElement | null };
        const { result } = renderHook(() => {
            const zoom = useWindowFitZoom(ref);

            element.dataset.zoom = String(zoom);

            return zoom;
        });

        expect(seen).toContain(true);
        expect(element.classList.contains(MEASURING_CLASS)).toBe(false);
        // 1240x720 would give 0.65 and a window too small to read; 720x580 gives 0.81.
        expect(result.current).toBe(measureWindowFitZoom(720, 580, 1070, 488));
        expect(result.current).toBe(0.81);
    });

    it('ignores the declared minimum of a window drawn at its own size', () => {
        vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
        laptop();

        // On a monitor the window is not stretched: it is drawn at 1240x720, and 720x580
        // would be a zoom that leaves the drawn window clipped.
        const element = phone(1240, 720);

        element.style.minWidth = '720px';
        element.style.minHeight = '580px';

        const ref = { current: element as HTMLElement | null };
        const { result } = renderHook(() => {
            const zoom = useWindowFitZoom(ref);

            element.dataset.zoom = String(zoom);

            return zoom;
        });

        expect(result.current).toBe(measureWindowFitZoom(1240, 720, 1277, 560));
    });

    it('is what both cards run, on touch too: the sheet CSS stretches them, the zoom fits their content', () => {
        const root = resolve(__dirname, '..', '..');

        for (const file of ['common/card/NitroCardView.tsx', 'layout/NitroCard.tsx']) {
            const view = readFileSync(resolve(root, file), 'utf8');

            expect(view).toContain('useWindowFitZoom(elementRef);');
            expect(view).not.toContain('IsTouchDevice');
        }
    });
});
