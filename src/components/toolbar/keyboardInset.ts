/* The on-screen keyboard does not shrink the layout viewport on iOS, nor on
   Android Chrome by default: it only shrinks (and may pan) the visual viewport,
   so a bar pinned to the layout bottom ends up behind the keys. The inset is the
   layout-space gap between the two bottoms; the chat frame adds it to its own.
   Only the top-level window sees the keyboard: an iframe's visual viewport is just
   the frame box (the client runs framed by the CMS, fullscreen included), so the
   gap is measured in the outermost same-origin window against the frame's bottom.
   Where the VirtualKeyboard API exists (Android Chrome) its geometry wins: in
   fullscreen landscape Chrome shrinks the visual viewport ~50px more than the keys
   really cover (measured on a Galaxy S25: viewport said 272px, keyboard was 223px). */

export const resolveKeyboardInset = (innerHeight: number, visualHeight: number, visualOffsetTop: number): number => {
    if (!Number.isFinite(innerHeight) || !Number.isFinite(visualHeight)) return 0;

    const offset = Number.isFinite(visualOffsetTop) ? visualOffsetTop : 0;

    return Math.max(0, Math.round(innerHeight - visualHeight - offset));
};

export const KEYBOARD_INSET_PROPERTY = '--keyboard-inset';

/* Keeps `--keyboard-inset` on :root in step with the visual viewport; returns the teardown. */
export const resolveMeasuringWindow = (win: Window): Window => {
    let current = win;

    while (current.parent !== current) {
        try {
            if (!current.parent.document || !current.frameElement) break;
        } catch {
            break;
        }

        current = current.parent;
    }

    return current;
};

/* Bottom of `win`'s content in the measuring window's layout space: the frame box when nested, the viewport height when top-level. */
const resolveLayoutBottom = (win: Window, measuring: Window): number => {
    if (win === measuring || !win.frameElement) return measuring.innerHeight;

    let bottom = win.frameElement.getBoundingClientRect().bottom;

    for (let current = win.parent; current !== measuring && current.frameElement; current = current.parent) {
        bottom += current.frameElement.getBoundingClientRect().top;
    }

    return bottom;
};

/* Height of `win`'s content the user can actually see. The CMS frames the client at
   100vh, which Android keeps at the URL-bar-hidden height: with the bar shown the frame
   runs ~100px past the outer viewport, and anything fitted to `innerHeight` is cut. */
export const resolveVisibleHeight = (win: Window): number => {
    const measuring = resolveMeasuringWindow(win);

    if (win === measuring || !win.frameElement) return win.innerHeight;

    const bottom = resolveLayoutBottom(win, measuring);
    const top = bottom - win.frameElement.getBoundingClientRect().height;

    return Math.max(0, Math.min(win.innerHeight, measuring.innerHeight - top));
};

type VirtualKeyboard = EventTarget & { overlaysContent: boolean; boundingRect: { y: number; height: number } };

/* The API only reports geometry in a top-level browsing context. */
const resolveVirtualKeyboard = (measuring: Window): VirtualKeyboard | undefined =>
    (measuring.parent === measuring ? (measuring.navigator as Navigator & { virtualKeyboard?: VirtualKeyboard }).virtualKeyboard : undefined);

export const resolveOverlayInset = (layoutBottom: number, keyboard: { y: number; height: number }): number =>
    (keyboard.height > 0 && Number.isFinite(keyboard.y) ? Math.max(0, Math.round(layoutBottom - keyboard.y)) : 0);

export const trackKeyboardInset = (root: HTMLElement = document.documentElement, win: Window = window): (() => void) => {
    const measuring = resolveMeasuringWindow(win);
    const keyboard = resolveVirtualKeyboard(measuring);

    if (keyboard) {
        const overlaid = keyboard.overlaysContent;
        const apply = () => root.style.setProperty(KEYBOARD_INSET_PROPERTY, `${resolveOverlayInset(resolveLayoutBottom(win, measuring), keyboard.boundingRect)}px`);

        keyboard.overlaysContent = true;
        apply();
        keyboard.addEventListener('geometrychange', apply);

        return () => {
            keyboard.removeEventListener('geometrychange', apply);
            keyboard.overlaysContent = overlaid;
            root.style.removeProperty(KEYBOARD_INSET_PROPERTY);
        };
    }

    const viewport = measuring.visualViewport;

    if (!viewport) return () => undefined;

    const apply = () => root.style.setProperty(KEYBOARD_INSET_PROPERTY, `${resolveKeyboardInset(resolveLayoutBottom(win, measuring), viewport.height, viewport.offsetTop)}px`);

    apply();
    viewport.addEventListener('resize', apply);
    viewport.addEventListener('scroll', apply);

    return () => {
        viewport.removeEventListener('resize', apply);
        viewport.removeEventListener('scroll', apply);
        root.style.removeProperty(KEYBOARD_INSET_PROPERTY);
    };
};
