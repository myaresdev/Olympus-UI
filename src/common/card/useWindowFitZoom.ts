import { type RefObject, useLayoutEffect, useState } from 'react';
import { resolveMeasuringWindow, resolveVisibleHeight } from '../../components/toolbar/keyboardInset';

/**
 * Every card window is laid out for a desktop monitor. On a laptop at 100% the viewport
 * is around 560 CSS pixels tall, so a 635px catalog filled it edge to edge and anything
 * clamped to the viewport only squeezed its own stage. Scaling the whole card keeps it in
 * proportion, whatever it is drawn at.
 *
 * It has to be worked out here: Chrome takes a number in `zoom` but not `min()` or
 * `calc()`, so the same rule in CSS silently reads as 1.
 */
const VIEWPORT_MARGIN = 16;
/** Below this the text stops being readable; the window is left to clip instead. Reached
 *  only on a phone (the cards there are stretched to the screen instead): a pear phone,
 *  671px tall, on a 384px screen held sideways needs 0.54, and 0.4 once the browser
 *  bar takes the screen down to 283px. */
const MINIMUM_ZOOM = 0.4;
/**
 * On touch FlatMobileSheet.css stretches every card to the viewport, so its rect no longer
 * says how big the window was drawn for. The class lifts that stretch for the read only;
 * a window the CSS already sizes to the viewport still measures as fitting.
 */
export const MEASURING_CLASS = 'nitro-card-measuring';

export const measureWindowFitZoom = (naturalWidth: number, naturalHeight: number, viewportWidth: number, viewportHeight: number) => {
    if (naturalWidth <= 0 || naturalHeight <= 0) return 1;

    // The margin is breathing room for a floating window. One already sized to the
    // viewport (the fullscreen cards on touch) owns the screen and keeps its pixels:
    // a zoom of 0.96 would only turn its pixel art bilinear (.nitro-card-zoomed).
    if (naturalWidth <= viewportWidth && naturalHeight <= viewportHeight) return 1;

    const byWidth = (viewportWidth - VIEWPORT_MARGIN) / naturalWidth;
    const byHeight = (viewportHeight - VIEWPORT_MARGIN) / naturalHeight;
    const fitted = Math.min(1, byWidth, byHeight);

    // Two decimals: a zoom that changes by a thousandth on every resize event redraws the
    // window - and any room previewer in it - for nothing.
    return Math.max(MINIMUM_ZOOM, Math.floor(fitted * 100) / 100);
};

/**
 * The zoom that fits the element in the viewport, measured off the element itself so a
 * window states its size once, in its own CSS.
 *
 * The rect is read with the current zoom applied, so dividing it back out gives the size
 * the window was drawn at. A window already clamped to the viewport measures as fitting
 * and keeps a zoom of 1, which is what it did before.
 *
 * `enabled` false keeps the zoom at 1 without measuring: components that stay mounted
 * and render their window only when visible (`if (!isVisible) return null`) pass the
 * visibility flag, since the ref is empty on the first pass and the effect has to run
 * again once the window exists.
 */
export const useWindowFitZoom = (elementRef: RefObject<HTMLElement | null>, enabled: boolean = true) => {
    const [zoom, setZoom] = useState(1);

    useLayoutEffect(() => {
        const element = elementRef.current;

        if (!enabled || !element) return;

        let applied = zoom;

        const measure = () => {
            const drawn = element.getBoundingClientRect();

            element.classList.add(MEASURING_CLASS);

            const rect = element.getBoundingClientRect();
            const { minWidth, minHeight } = getComputedStyle(element);

            element.classList.remove(MEASURING_CLASS);

            let naturalWidth = rect.width / applied;
            let naturalHeight = rect.height / applied;

            // Stretched to the screen (the class changed the rect): the box the content gets
            // is the viewport over the zoom, so what has to fit is the smallest size the
            // window declares it works at, not the size it opens at on a monitor - the
            // avatar editor opens at 1240x720 and works down to 720x580, and on a 488px
            // screen the first gives 0.65, the second 0.81.
            if (Math.abs(drawn.width - rect.width) > 1 || Math.abs(drawn.height - rect.height) > 1) {
                const floorWidth = parseFloat(minWidth) || 0;
                const floorHeight = parseFloat(minHeight) || 0;

                if (floorWidth > 0) naturalWidth = Math.min(naturalWidth, floorWidth);
                if (floorHeight > 0) naturalHeight = Math.min(naturalHeight, floorHeight);
            }

            const next = measureWindowFitZoom(naturalWidth, naturalHeight, window.innerWidth, resolveVisibleHeight(window));

            if (next === applied) return;

            applied = next;
            setZoom(next);
        };

        measure();

        // The window itself may change size after mount: the catalog widens to its tabs.
        const observer = new ResizeObserver(measure);

        // Framed by the CMS, the browser bar changes the outer viewport, not the frame.
        const outer = resolveMeasuringWindow(window);

        observer.observe(element);
        window.addEventListener('resize', measure);
        if (outer !== window) outer.addEventListener('resize', measure);

        return () => {
            observer.disconnect();
            window.removeEventListener('resize', measure);
            if (outer !== window) outer.removeEventListener('resize', measure);
        };
        // The rect is divided by the zoom it was measured under, so a re-run per zoom is
        // what keeps the two in step.
    }, [elementRef, zoom, enabled]);

    return zoom;
};
