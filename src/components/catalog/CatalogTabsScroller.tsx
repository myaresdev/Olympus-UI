import { FC, ReactNode, RefObject, useEffect } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { localizeWithFallback } from '../../api';
import { useScrollArrows } from '../toolbar/mobile/MobileSheetScroller';

type CatalogTabsScrollerProps = {
    shellRef: RefObject<HTMLElement | null>;
    children: ReactNode;
};

/* On a phone the category strip scrolls sideways and nothing said so: an arrow on each
   side that has more shows it, and pages the strip when tapped. Anywhere else the strip
   never scrolls, and FlatCatalog.css leaves this wrapper without a box of its own. */
export const CatalogTabsScroller: FC<CatalogTabsScrollerProps> = ({ shellRef, children }) => {
    const { arrows, update, page } = useScrollArrows(shellRef);

    useEffect(() => {
        const shell = shellRef.current;

        if (!shell) return;

        shell.addEventListener('scroll', update, { passive: true });

        return () => shell.removeEventListener('scroll', update);
    }, [shellRef, update]);

    return (
        <div className={`nitro-catalog-tabs-scroller${arrows.left ? ' has-left' : ''}${arrows.right ? ' has-right' : ''}`}>
            {arrows.left && (
                <button
                    type="button"
                    className="nitro-catalog-tabs-arrow is-left"
                    aria-label={localizeWithFallback('mobile.sheet.scroll.back', 'Indietro')}
                    onClick={() => page(-1)}
                >
                    <FaChevronLeft />
                </button>
            )}
            {children}
            {arrows.right && (
                <button
                    type="button"
                    className="nitro-catalog-tabs-arrow is-right"
                    aria-label={localizeWithFallback('mobile.sheet.scroll.forward', 'Avanti')}
                    onClick={() => page(1)}
                >
                    <FaChevronRight />
                </button>
            )}
        </div>
    );
};
