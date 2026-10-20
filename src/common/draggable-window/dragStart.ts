const CONTROLS = 'button, input, select, textarea, a, [data-no-drag]';

/* A press on a control is a click; a press on a scroll container's own vertical
   scrollbar is a scroll. Neither starts a drag. A finger has no offset to check: touch
   scrollbars are overlays. */
export const isDragStartTarget = (target: HTMLElement | null, offsetX?: number): boolean => {
    if (!target) return true;
    if (target.closest?.(CONTROLS)) return false;
    if (offsetX === undefined) return true;

    return !(target.clientWidth > 0 && target.clientWidth < target.offsetWidth && offsetX >= target.clientWidth);
};

/* A finger down on a list that can scroll (a chat, the friends) has to scroll it: the
   drag is only taken from the handle's static parts. Walks from the target up to the
   handle itself. */
export const isInsideScroller = (target: HTMLElement | null, handle: HTMLElement, computedStyle: (element: HTMLElement) => CSSStyleDeclaration = (element) => getComputedStyle(element)): boolean => {
    for (let element = target; element && element !== handle; element = element.parentElement) {
        const { overflowY, overflowX } = computedStyle(element);
        const scrolls = (value: string) => value === 'auto' || value === 'scroll';

        if ((scrolls(overflowY) && element.scrollHeight > element.clientHeight) || (scrolls(overflowX) && element.scrollWidth > element.clientWidth)) return true;
    }

    return false;
};
