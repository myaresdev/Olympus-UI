import { afterEach, describe, expect, it, vi } from 'vitest';
import { KEYBOARD_INSET_PROPERTY, resolveKeyboardInset, resolveMeasuringWindow, resolveOverlayInset, resolveVisibleHeight, trackKeyboardInset } from './keyboardInset';

describe('resolveVisibleHeight', () => {
    const framed = (frameHeight: number, outerHeight: number, frameTop = 0) => {
        const top = { innerHeight: outerHeight, document: {} } as unknown as Window;
        const frameElement = { getBoundingClientRect: () => ({ top: frameTop, height: frameHeight, bottom: frameTop + frameHeight }) } as unknown as Element;
        const own = { innerHeight: frameHeight, frameElement, document: {} } as unknown as Window;

        Object.assign(top, { parent: top, top });
        Object.assign(own, { parent: top, top });

        return own;
    };

    it('is the window height when top-level', () => {
        const top = { innerHeight: 384 } as unknown as Window;

        Object.assign(top, { parent: top });

        expect(resolveVisibleHeight(top)).toBe(384);
    });

    it('cuts a frame that runs past the outer viewport at the outer bottom', () => {
        // Android keeps 100vh at the bar-hidden height: the CMS frame is 384px in a 283px viewport.
        expect(resolveVisibleHeight(framed(384, 283))).toBe(283);
        expect(resolveVisibleHeight(framed(384, 384))).toBe(384);
        expect(resolveVisibleHeight(framed(300, 384))).toBe(300);
        expect(resolveVisibleHeight(framed(384, 283, 40))).toBe(243);
    });
});

describe('keyboard inset', () => {
    it('is the gap between the layout bottom and the visual viewport bottom, never negative', () => {
        expect(resolveKeyboardInset(932, 932, 0)).toBe(0);
        // iPhone keyboard up: the visual viewport loses its height.
        expect(resolveKeyboardInset(932, 596, 0)).toBe(336);
        // Safari also pans the visual viewport down to the field: the pan is part of the gap.
        expect(resolveKeyboardInset(932, 596, 100)).toBe(236);
        expect(resolveKeyboardInset(932, 940, 0)).toBe(0);
        expect(resolveKeyboardInset(NaN, 596, 0)).toBe(0);
    });

    describe('tracking', () => {
        const original = window.visualViewport;

        afterEach(() => {
            Object.defineProperty(window, 'visualViewport', { value: original, configurable: true });
            document.documentElement.style.removeProperty(KEYBOARD_INSET_PROPERTY);
        });

        it('writes the property on :root, follows resize and scroll, and clears it on teardown', () => {
            const listeners = new Map<string, () => void>();
            const viewport = { height: 932, offsetTop: 0, addEventListener: vi.fn((type: string, fn: () => void) => listeners.set(type, fn)), removeEventListener: vi.fn() };

            Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true });
            Object.defineProperty(window, 'innerHeight', { value: 932, configurable: true });

            const stop = trackKeyboardInset();

            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('0px');

            viewport.height = 596;
            listeners.get('resize')();
            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('336px');

            viewport.offsetTop = 50;
            listeners.get('scroll')();
            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('286px');

            stop();
            expect(viewport.removeEventListener).toHaveBeenCalledTimes(2);
            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('');
        });

        it('measures in the outermost same-origin window against the frame bottom when the client is framed', () => {
            const listeners = new Map<string, () => void>();
            const viewport = { height: 832, offsetTop: 0, addEventListener: vi.fn((type: string, fn: () => void) => listeners.set(type, fn)), removeEventListener: vi.fn() };
            const top = { innerHeight: 832, visualViewport: viewport, navigator: {}, document: {} } as unknown as Window;
            const frameElement = { getBoundingClientRect: () => ({ top: 0, height: 832, bottom: 832 }) } as unknown as Element;
            // The client's own visual viewport is just the frame box: it never shrinks for the keyboard.
            const own = { innerHeight: 832, visualViewport: { height: 832, offsetTop: 0, addEventListener: vi.fn(), removeEventListener: vi.fn() }, frameElement, document: {} } as unknown as Window;

            Object.assign(top, { parent: top, top });
            Object.assign(own, { parent: top, top });

            expect(resolveMeasuringWindow(own)).toBe(top);

            const stop = trackKeyboardInset(document.documentElement, own);

            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('0px');

            viewport.height = 424.53;
            listeners.get('resize')();
            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('407px');

            stop();
        });

        it('prefers the VirtualKeyboard geometry when the top-level window has it, letting the keys overlay content', () => {
            const listeners = new Map<string, () => void>();
            const keyboard = { overlaysContent: false, boundingRect: { y: 0, height: 0 }, addEventListener: vi.fn((type: string, fn: () => void) => listeners.set(type, fn)), removeEventListener: vi.fn() };
            const viewport = { height: 384, offsetTop: 0, addEventListener: vi.fn(), removeEventListener: vi.fn() };
            const top = { innerHeight: 384, visualViewport: viewport, navigator: { virtualKeyboard: keyboard }, document: {} } as unknown as Window;

            Object.assign(top, { parent: top, top });

            const stop = trackKeyboardInset(document.documentElement, top);

            expect(keyboard.overlaysContent).toBe(true);
            expect(viewport.addEventListener).not.toHaveBeenCalled();
            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('0px');

            // Galaxy S25 fullscreen landscape: the keys really cover 223px of the 384px viewport.
            keyboard.boundingRect = { y: 161, height: 223 };
            listeners.get('geometrychange')();
            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('223px');

            stop();
            expect(keyboard.overlaysContent).toBe(false);
            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('');
        });

        it('reads the keyboard geometry as a gap from the layout bottom, zero when hidden', () => {
            expect(resolveOverlayInset(384, { y: 161, height: 223 })).toBe(223);
            expect(resolveOverlayInset(384, { y: 0, height: 0 })).toBe(0);
            expect(resolveOverlayInset(832, { y: 425, height: 407 })).toBe(407);
        });

        it('stays in its own window when the parent is cross-origin', () => {
            const own = { frameElement: null, document: {} } as unknown as Window;
            const parent = {} as Window;

            Object.defineProperty(parent, 'document', { get: () => { throw new DOMException('Blocked', 'SecurityError'); } });
            Object.assign(own, { parent });

            expect(resolveMeasuringWindow(own)).toBe(own);
        });

        it('is a no-op where the browser has no visual viewport', () => {
            Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });

            expect(() => trackKeyboardInset()()).not.toThrow();
            expect(document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY)).toBe('');
        });
    });
});
