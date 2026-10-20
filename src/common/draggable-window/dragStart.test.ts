import { describe, expect, it } from 'vitest';
import { isDragStartTarget, isInsideScroller } from './dragStart';

const box = (clientWidth: number, offsetWidth: number) => {
    const element = document.createElement('div');

    Object.defineProperty(element, 'clientWidth', { value: clientWidth });
    Object.defineProperty(element, 'offsetWidth', { value: offsetWidth });

    return element;
};

describe('isDragStartTarget', () => {
    it('lets a press on the handle itself start a drag', () => {
        expect(isDragStartTarget(box(480, 480), 240)).toBe(true);
        expect(isDragStartTarget(null, 0)).toBe(true);
    });

    it('leaves controls to their click, wherever the press lands in them', () => {
        const button = document.createElement('button');
        const label = document.createElement('span');

        button.append(label);

        expect(isDragStartTarget(button, 10)).toBe(false);
        expect(isDragStartTarget(label, 10)).toBe(false);
    });

    it('leaves a press on a vertical scrollbar to the scroll', () => {
        const list = box(300, 317);

        expect(isDragStartTarget(list, 310)).toBe(false);
        expect(isDragStartTarget(list, 150)).toBe(true);
        // A finger has no offset to compare: never a scrollbar.
        expect(isDragStartTarget(list)).toBe(true);
    });
});

describe('isInsideScroller', () => {
    const handle = document.createElement('div');

    const scroller = (overflowY: string, scrollHeight: number, clientHeight: number) => {
        const element = document.createElement('div');

        Object.defineProperty(element, 'scrollHeight', { value: scrollHeight });
        Object.defineProperty(element, 'clientHeight', { value: clientHeight });
        Object.defineProperty(element, 'scrollWidth', { value: 100 });
        Object.defineProperty(element, 'clientWidth', { value: 100 });
        element.dataset.overflowY = overflowY;
        handle.append(element);

        return element;
    };

    const style = (element: HTMLElement) => ({ overflowY: element.dataset.overflowY ?? 'visible', overflowX: 'visible' }) as CSSStyleDeclaration;

    it('finds a list that has something to scroll between the finger and the handle', () => {
        const list = scroller('auto', 900, 300);
        const row = document.createElement('div');

        list.append(row);

        expect(isInsideScroller(row, handle, style)).toBe(true);
    });

    it('ignores a list that fits, and anything that only clips', () => {
        expect(isInsideScroller(scroller('auto', 300, 300), handle, style)).toBe(false);
        expect(isInsideScroller(scroller('hidden', 900, 300), handle, style)).toBe(false);
        expect(isInsideScroller(handle, handle, style)).toBe(false);
    });
});
