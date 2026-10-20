import { type CSSProperties, type RefObject, useLayoutEffect, useMemo, useState } from 'react';

/**
 * The original client's window was 570 wide because its search field sat in the
 * sidebar and its banner ate the top of the body. With the search in the header
 * and the banner gone, the body has to fit a 212px sidebar plus a six-column
 * grid of full-size tiles, which is what the 830 floor buys.
 */
const CATALOG_WINDOW_BASE_WIDTH = 830;
const CATALOG_WINDOW_HEIGHT = 635;
const CATALOG_WINDOW_MAX_WIDTH = 1040;
// Bordi finestra (2+2) + padding contenuto card + margine ultimo tab + margine di
// sicurezza per evitare che l'ultima categoria venga clippata dall'overflow:hidden.
const CATALOG_FRAME_PADDING = 28;
/**
 * Set on the tab shell when the categories no longer fit even at the maximum width. Only then
 * are the tabs allowed to shrink; the measurement below always runs without it, because a tab
 * squeezed by the window cannot be used to decide how wide that window should be.
 */
const CONDENSED_CLASS = 'is-condensed';

/** Sum tab widths (margins INCLUDED) — never use shell.scrollWidth (infinite growth loop). */
const measureCatalogTabStripWidth = (shell: HTMLElement) => {
    // Read the tabs at their natural width. Removing and restoring the class inside one task
    // means the browser never paints the intermediate state.
    const wasCondensed = shell.classList.contains(CONDENSED_CLASS);

    if (wasCondensed) shell.classList.remove(CONDENSED_CLASS);

    const tabs = shell.querySelectorAll<HTMLElement>('.nitro-card-tab-item');
    let tabsWidth = 0;

    tabs.forEach((tab) => {
        const style = window.getComputedStyle(tab);
        const marginX = Number.parseFloat(style.marginLeft || '0') + Number.parseFloat(style.marginRight || '0');

        // offsetWidth esclude i margini: vanno sommati o l'ultima tab viene tagliata.
        tabsWidth += tab.offsetWidth + marginX;
    });

    const horizontalBox = (element: Element, gaps: number) => {
        const style = window.getComputedStyle(element);
        const gap = Number.parseFloat(style.columnGap) || 0;

        return (
            Number.parseFloat(style.paddingLeft) +
            Number.parseFloat(style.paddingRight) +
            (Number.parseFloat(style.borderLeftWidth) || 0) +
            (Number.parseFloat(style.borderRightWidth) || 0) +
            gap * Math.max(0, gaps)
        );
    };

    // The tabs sit in a rail inside the shell: its padding and the gaps between the tabs are
    // part of the strip too, or the last category is clipped by exactly that much.
    const rail = tabs[0]?.parentElement;
    let frame = horizontalBox(shell, rail && rail !== shell ? 0 : tabs.length - 1);

    if (rail && rail !== shell) frame += horizontalBox(rail, tabs.length - 1);

    if (wasCondensed) shell.classList.add(CONDENSED_CLASS);

    return Math.ceil(tabsWidth + frame);
};

export const useCatalogWindowWidth = (
    tabsShellRef: RefObject<HTMLElement | null>,
    enabled: boolean,
    ...remeasureDeps: unknown[]
) => {
    const [stripWidth, setStripWidth] = useState(CATALOG_WINDOW_BASE_WIDTH);

    useLayoutEffect(() => {
        if (!enabled) return;

        const shell = tabsShellRef.current;
        if (!shell) return;

        const measure = () => {
            const strip = measureCatalogTabStripWidth(shell);
            const needed = strip + CATALOG_FRAME_PADDING;
            const next = Math.min(CATALOG_WINDOW_MAX_WIDTH, Math.max(CATALOG_WINDOW_BASE_WIDTH, needed));

            setStripWidth((current) => (current === next ? current : next));
            // Beyond the ceiling, or in a window the user dragged narrower than the strip, it
            // cannot be shown whole: let the tabs give way rather than let the last categories
            // disappear under the shell's overflow.
            shell.classList.toggle(CONDENSED_CLASS, needed > CATALOG_WINDOW_MAX_WIDTH || strip > shell.clientWidth);
        };

        measure();
        // Ri-misura dopo che font/icone delle tab hanno preso la larghezza finale
        // (al primo layout le tab possono risultare piu' strette del reale).
        const rafId = requestAnimationFrame(measure);

        const tabObserver = new ResizeObserver(measure);

        // The shell follows the window, so this is what sees the corner handle at work.
        tabObserver.observe(shell);

        const observeTabs = () => {
            shell.querySelectorAll<HTMLElement>('.nitro-card-tab-item').forEach((tab) => {
                tabObserver.observe(tab);
            });
        };

        observeTabs();

        const listObserver = new MutationObserver(() => {
            tabObserver.disconnect();
            observeTabs();
            measure();
        });

        listObserver.observe(shell, { childList: true, subtree: false });
        window.addEventListener('resize', measure);

        return () => {
            cancelAnimationFrame(rafId);
            tabObserver.disconnect();
            listObserver.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [enabled, tabsShellRef, ...remeasureDeps]);

    // Variables only: an inline width would be re-applied on every re-measure and undo
    // whatever size the user dragged the window to.
    return useMemo(
        () =>
            ({
                '--nitro-catalog-window-width': `${stripWidth}px`,
                '--nitro-catalog-window-height': `${CATALOG_WINDOW_HEIGHT}px`
            }) as CSSProperties,
        [stripWidth]
    );
};

export const parseCatalogTabLabel = (label: string) => {
    const trimmed = (label || '').trim();
    const match = trimmed.match(/^(.*?)(?:\s*\((\d+)\))\s*$/);

    if (!match) {
        return { name: trimmed, count: null as number | null };
    }

    const name = match[1].trim();
    const count = Number.parseInt(match[2], 10);

    return {
        name: name || trimmed,
        count: Number.isFinite(count) ? count : null
    };
};
