import { cleanup, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatalogTabsScroller } from './CatalogTabsScroller';

vi.mock('../../api', () => ({
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

afterEach(() => cleanup());

const fakeStrip = (shell: HTMLElement, scrollLeft: number, scrollWidth: number, clientWidth: number) => {
    Object.defineProperty(shell, 'scrollWidth', { configurable: true, value: scrollWidth });
    Object.defineProperty(shell, 'clientWidth', { configurable: true, value: clientWidth });
    Object.defineProperty(shell, 'scrollLeft', { configurable: true, value: scrollLeft, writable: true });
    shell.scrollBy = vi.fn();
    fireEvent.scroll(shell);
};

const mount = () => {
    const shellRef = createRef<HTMLDivElement>();
    const view = render(
        <CatalogTabsScroller shellRef={shellRef}>
            <div ref={shellRef} className="nitro-catalog-tabs-shell">
                <div className="nitro-catalog-tabs-rail" />
            </div>
        </CatalogTabsScroller>
    );
    const wrapper = view.container.firstElementChild as HTMLElement;

    return {
        ...view,
        shell: shellRef.current!,
        wrapper,
        arrow: (side: 'left' | 'right') => wrapper.querySelector<HTMLElement>(`.nitro-catalog-tabs-arrow.is-${side}`)
    };
};

describe('CatalogTabsScroller', () => {
    it('wraps the strip and shows no arrow while every category fits', () => {
        const { shell, wrapper, arrow } = mount();

        expect(wrapper.className).toBe('nitro-catalog-tabs-scroller');
        expect(shell.parentElement).toBe(wrapper);
        expect(arrow('left')).toBeNull();
        expect(arrow('right')).toBeNull();
    });

    it('shows the arrow on the side that has more, and pages the strip that way', () => {
        const { shell, wrapper, arrow } = mount();

        // The strip measured on a 360px phone: 563px of tabs in 358px.
        fakeStrip(shell, 0, 563, 358);

        expect(arrow('left')).toBeNull();
        expect(arrow('right')).toHaveAttribute('aria-label', 'Avanti');
        expect(wrapper).toHaveClass('has-right');
        expect(wrapper).not.toHaveClass('has-left');

        fireEvent.click(arrow('right')!);
        expect(shell.scrollBy).toHaveBeenCalledWith({ left: 251, behavior: 'smooth' });

        fakeStrip(shell, 100, 563, 358);
        expect(arrow('left')).not.toBeNull();
        expect(arrow('right')).not.toBeNull();

        fakeStrip(shell, 205, 563, 358);
        expect(arrow('right')).toBeNull();
        expect(arrow('left')).toHaveAttribute('aria-label', 'Indietro');
        expect(wrapper).toHaveClass('has-left');

        fireEvent.click(arrow('left')!);
        expect(shell.scrollBy).toHaveBeenCalledWith({ left: -251, behavior: 'smooth' });
    });

    it('stops following the strip once it is gone', () => {
        const { shell, unmount } = mount();
        const remove = vi.spyOn(shell, 'removeEventListener');

        unmount();

        expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
    });
});
