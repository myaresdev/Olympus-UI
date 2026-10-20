import { FC, HTMLAttributes, ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { mobileSheetText } from './mobileSheetItems';

type ArrowState = { left: boolean; right: boolean };

/* Which arrows a horizontal track needs; a 1px slack absorbs fractional widths. */
export const scrollArrowState = (scrollLeft: number, scrollWidth: number, clientWidth: number): ArrowState => ({
    left: scrollLeft > 1,
    right: scrollLeft + clientWidth < scrollWidth - 1
});

type MobileSheetScrollerProps = {
    className?: string;
    trackClassName: string;
    trackProps?: HTMLAttributes<HTMLDivElement>;
    children: ReactNode;
};

/* A row that scrolls sideways by touch and, where the content overflows, by two
   arrows that page it; the arrows only appear on the side that has more to show. */
export const MobileSheetScroller: FC<MobileSheetScrollerProps> = ({ className = '', trackClassName, trackProps = {}, children }) => {
    const trackRef = useRef<HTMLDivElement>(null);
    const [arrows, setArrows] = useState<ArrowState>({ left: false, right: false });

    const update = useCallback(() => {
        const track = trackRef.current;

        if (!track) return;

        const next = scrollArrowState(track.scrollLeft, track.scrollWidth, track.clientWidth);

        setArrows((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
    }, []);

    useLayoutEffect(update);

    useEffect(() => {
        const track = trackRef.current;

        if (!track || typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(update);

        observer.observe(track);
        Array.from(track.children).forEach((child) => observer.observe(child));

        return () => observer.disconnect();
    }, [update, children]);

    const page = (direction: -1 | 1) => {
        const track = trackRef.current;

        if (!track) return;

        track.scrollBy({ left: direction * Math.round(track.clientWidth * 0.7), behavior: 'smooth' });
    };

    return (
        <div className={`mobile-sheet__scroller ${className} ${arrows.left ? 'has-left' : ''} ${arrows.right ? 'has-right' : ''}`}>
            {arrows.left && (
                <button type="button" className="mobile-sheet__scroll-arrow is-left" aria-label={mobileSheetText('mobile.sheet.scroll.back', 'Indietro')} onClick={() => page(-1)}>
                    <FaChevronLeft />
                </button>
            )}
            <div {...trackProps} ref={trackRef} className={`mobile-sheet__scroller-track ${trackClassName}`} onScroll={update}>
                {children}
            </div>
            {arrows.right && (
                <button type="button" className="mobile-sheet__scroll-arrow is-right" aria-label={mobileSheetText('mobile.sheet.scroll.forward', 'Avanti')} onClick={() => page(1)}>
                    <FaChevronRight />
                </button>
            )}
        </div>
    );
};
