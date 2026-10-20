/* Swipes on the sheet. Opening is any clear pull up on the handle. Closing is a
   clear pull down on the panel: mostly vertical, so a sideways scroll through a
   chip or tab row that drifts a little does not count, and not begun inside
   content that was scrolled down, where the same finger movement is just
   scrolling back up. */

export const OPEN_SWIPE_PX = 24;
export const CLOSE_SWIPE_PX = 56;

export type SwipeStart = { x: number; y: number; scrolled: boolean };
export type SwipePoint = { x: number; y: number };

export const isOpenSwipe = (start: SwipePoint, end: SwipePoint): boolean => start.y - end.y > OPEN_SWIPE_PX;

export const isCloseSwipe = (start: SwipeStart, end: SwipePoint): boolean => {
    const dy = end.y - start.y;

    return !start.scrolled && dy > CLOSE_SWIPE_PX && dy > Math.abs(end.x - start.x) * 2;
};

/* Whether the touch began inside a scrolled-down body, read before the finger moves. */
export const isScrolledContent = (target: EventTarget | null): boolean => {
    const body = target instanceof Element ? target.closest<HTMLElement>('.mobile-sheet__body') : null;

    return (body?.scrollTop ?? 0) > 0;
};
