import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsPillView } from './EventsPillView';

const state = vi.hoisted(() => ({ live: null as unknown, links: [] as string[], visited: [] as number[] }));

vi.mock('@olympus/renderer', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@olympus/renderer')>();

    return { ...actual, CreateLinkEvent: (link: string) => state.links.push(link) };
});

vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();

    return {
        ...actual,
        localizeWithFallback: (_key: string, fallback: string, names: string[] = [], values: string[] = []) =>
            names.reduce((text, name, index) => text.replace(`%${name}%`, values[index]), fallback),
        TryVisitRoom: (roomId: number) => state.visited.push(roomId)
    };
});

vi.mock('../../hooks', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../hooks')>();

    return { ...actual, useUpcomingEvents: () => ({ events: [], live: state.live, serverNow: 0 }) };
});

const pills = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLButtonElement>('.side-pills > button'));

describe('side pills under the purse', () => {
    beforeEach(() => {
        state.live = null;
        state.links = [];
        state.visited = [];
    });

    afterEach(cleanup);

    it('shows one labelled calendar pill, in the shared pill skin, while nothing is running', () => {
        const { container } = render(<EventsPillView />);
        const [calendar, ...rest] = pills(container);

        expect(rest).toHaveLength(0);
        expect(calendar.className).toBe('ui-pill ui-pill--sm side-pills__pill');
        expect(calendar.textContent).toBe('Events');

        fireEvent.click(calendar);

        expect(state.links).toEqual(['events-schedule/toggle']);
    });

    it('puts the running event first, one click from its room, and shrinks the calendar to its icon', () => {
        state.live = { title: 'Maze night', hostName: 'Skeleton', roomId: 42 };

        const { container } = render(<EventsPillView />);
        const [live, calendar] = pills(container);

        expect(live.className).toBe('ui-pill ui-pill--sm side-pills__pill side-pills__pill--grow');
        expect(live.querySelector('.side-pills__label')?.textContent).toBe('Skeleton is hosting events!');
        expect(live.getAttribute('title')).toBe('Maze night');
        expect(calendar.textContent).toBe('');
        expect(calendar.getAttribute('aria-label')).toBe('Events Schedule');

        fireEvent.click(live);

        expect(state.visited).toEqual([42]);
        expect(state.links).toEqual([]);
    });

    it('opens the calendar instead when the running event has no room', () => {
        state.live = { title: 'Maze night', hostName: 'Skeleton', roomId: 0 };

        const { container } = render(<EventsPillView />);

        fireEvent.click(pills(container)[0]);

        expect(state.visited).toEqual([]);
        expect(state.links).toEqual(['events-schedule/show']);
    });
});
