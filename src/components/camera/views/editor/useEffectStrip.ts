import { UIEvent, useCallback, useEffect, useRef, useState, WheelEvent } from 'react';

/**
 * A horizontal strip that hides its scrollbar: the wheel scrolls it sideways and the
 * two arrows page it, each one switched off once its end is in view.
 */
export const useEffectStrip = (resetKey: unknown) => {
    const scrollerRef = useRef<HTMLDivElement>(null);
    const [canPrev, setCanPrev] = useState(false);
    const [canNext, setCanNext] = useState(false);

    const updateArrows = useCallback(() => {
        const scroller = scrollerRef.current;

        if (!scroller) return;

        const maxLeft = scroller.scrollWidth - scroller.clientWidth;

        setCanPrev(scroller.scrollLeft > 1);
        setCanNext(scroller.scrollLeft < maxLeft - 1);
    }, []);

    useEffect(() => {
        const scroller = scrollerRef.current;

        if (scroller) scroller.scrollLeft = 0;

        updateArrows();
    }, [resetKey, updateArrows]);

    const page = useCallback((direction: -1 | 1) => {
        const scroller = scrollerRef.current;

        if (!scroller) return;

        scroller.scrollBy({ left: direction * scroller.clientWidth, behavior: 'smooth' });
    }, []);

    const onWheel = useCallback((event: WheelEvent<HTMLDivElement>) => {
        const scroller = scrollerRef.current;

        if (!scroller || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

        scroller.scrollLeft += event.deltaY;
    }, []);

    const onScroll = useCallback((_event: UIEvent<HTMLDivElement>) => updateArrows(), [updateArrows]);

    return { scrollerRef, canPrev, canNext, page, onWheel, onScroll };
};
