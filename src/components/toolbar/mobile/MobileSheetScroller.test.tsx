import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MobileSheetScroller, scrollArrowState } from './MobileSheetScroller';

vi.mock('../../../api', () => ({ LocalizeText: (key: string) => key }));

afterEach(() => cleanup());

const fakeTrack = (track: HTMLElement, scrollLeft: number, scrollWidth: number, clientWidth: number) => {
    Object.defineProperty(track, 'scrollWidth', { configurable: true, value: scrollWidth });
    Object.defineProperty(track, 'clientWidth', { configurable: true, value: clientWidth });
    Object.defineProperty(track, 'scrollLeft', { configurable: true, value: scrollLeft, writable: true });
};

describe('scrollArrowState', () => {
    it('shows no arrow when everything fits', () => {
        expect(scrollArrowState(0, 300, 300)).toEqual({ left: false, right: false });
    });

    it('shows only the side that still has content', () => {
        expect(scrollArrowState(0, 600, 300)).toEqual({ left: false, right: true });
        expect(scrollArrowState(150, 600, 300)).toEqual({ left: true, right: true });
        expect(scrollArrowState(300, 600, 300)).toEqual({ left: true, right: false });
    });
});

describe('MobileSheetScroller', () => {
    it('renders the track with the given class and role, and pages it with the arrows', () => {
        const { container } = render(
            <MobileSheetScroller trackClassName="mobile-sheet__chips" trackProps={{ role: 'tablist' }}>
                <button type="button">a</button>
            </MobileSheetScroller>
        );
        const track = container.querySelector<HTMLElement>('.mobile-sheet__scroller-track')!;

        expect(track.classList.contains('mobile-sheet__chips')).toBe(true);
        expect(track.getAttribute('role')).toBe('tablist');
        expect(container.querySelector('.mobile-sheet__scroll-arrow')).toBeNull();

        fakeTrack(track, 0, 900, 300);
        track.scrollBy = vi.fn();
        fireEvent.scroll(track);

        expect(container.querySelector('.mobile-sheet__scroll-arrow.is-left')).toBeNull();
        expect(container.firstElementChild!.classList.contains('has-right')).toBe(true);
        expect(container.firstElementChild!.classList.contains('has-left')).toBe(false);
        fireEvent.click(container.querySelector('.mobile-sheet__scroll-arrow.is-right')!);
        expect(track.scrollBy).toHaveBeenCalledWith({ left: 210, behavior: 'smooth' });

        fakeTrack(track, 600, 900, 300);
        fireEvent.scroll(track);

        expect(container.querySelector('.mobile-sheet__scroll-arrow.is-right')).toBeNull();
        fireEvent.click(container.querySelector('.mobile-sheet__scroll-arrow.is-left')!);
        expect(track.scrollBy).toHaveBeenLastCalledWith({ left: -210, behavior: 'smooth' });
    });
});
