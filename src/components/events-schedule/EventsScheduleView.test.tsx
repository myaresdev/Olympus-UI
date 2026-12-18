import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsScheduleView } from './EventsScheduleView';

const state = vi.hoisted(() => ({
    tracker: null as { linkReceived: (url: string) => void },
    onSchedule: null as (event: unknown) => void,
    live: null as unknown,
    now: 0,
    sent: [] as { name: string; args: unknown[] }[],
    visited: [] as number[],
    // One array for the whole run, as the hook's state is: a new one per render would re-request the day.
    upcoming: [] as unknown[]
}));

vi.mock('@olympus/renderer', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@olympus/renderer')>();
    const composer = (name: string) =>
        class {
            public name = name;
            public args: unknown[];

            constructor(...args: unknown[]) {
                this.args = args;
            }
        };

    return {
        ...actual,
        AddLinkEventTracker: (tracker: { linkReceived: (url: string) => void }) => (state.tracker = tracker),
        RemoveLinkEventTracker: vi.fn(),
        EventsScheduleEvent: class {},
        RequestEventsScheduleComposer: composer('request'),
        SaveScheduledEventComposer: composer('save'),
        DeleteScheduledEventComposer: composer('delete'),
        AskForEventComposer: composer('ask')
    };
});

vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();

    return {
        ...actual,
        localizeWithFallback: (_key: string, fallback: string, names: string[] = [], values: string[] = []) =>
            names.reduce((text, name, index) => text.replace(`%${name}%`, values[index]), fallback),
        SendMessageComposer: (composer: { name: string; args: unknown[] }) => state.sent.push(composer),
        TryVisitRoom: (roomId: number) => state.visited.push(roomId)
    };
});

vi.mock('../../common', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../common')>();

    return {
        ...actual,
        DraggableWindow: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
        LayoutAvatarHeadTileView: ({ figure, className = '' }: { figure: string; className?: string }) => <div className={`head ${className}`} data-figure={figure} />
    };
});

vi.mock('../../hooks', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../hooks')>();

    return {
        ...actual,
        useMessageEvent: (_type: unknown, handler: (event: unknown) => void) => (state.onSchedule = handler),
        useUpcomingEvents: () => ({ events: state.upcoming, live: state.live, serverNow: state.now })
    };
});

const hour = (h: number) => Math.floor(new Date(2026, 11, 8, h).getTime() / 1000);
const from = hour(0);
const event = (h: number, title: string, hostName: string, roomId = 5) => ({ startsAt: hour(h), title, hostId: 1, hostName, hostFigure: `fig-${hostName}`, roomId });

const open = (answer: { events?: unknown[]; canManage?: boolean; requestCount?: number; hasRequested?: boolean } = {}) => {
    const view = render(<EventsScheduleView />);

    act(() => state.tracker.linkReceived('events-schedule/show'));
    act(() => state.onSchedule({ getParser: () => ({ from, events: [], canManage: false, requestCount: 0, hasRequested: false, ...answer }) }));

    return view.container;
};
const slots = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLButtonElement>('.events-schedule__slot'));
const sentNames = () => state.sent.map((composer) => composer.name);

describe('EventsScheduleView', () => {
    beforeEach(() => {
        state.now = hour(19) + 600;
        state.live = null;
        state.sent = [];
        state.visited = [];
    });

    afterEach(cleanup);

    it('stays closed until its link opens it, then asks for the day', () => {
        const { container } = render(<EventsScheduleView />);

        expect(container.querySelector('.events-schedule')).toBeNull();

        act(() => state.tracker.linkReceived('events-schedule/show'));

        expect(container.querySelector('.events-schedule.ui-flat')).not.toBeNull();
        expect(state.sent.map((composer) => [composer.name, ...composer.args])).toEqual([['request', from]]);
    });

    it('is headed like the other flat windows: the shared brand block, no title of its own in the bar', () => {
        const container = open();

        expect(container.querySelector('.events-schedule.ui-flat.ui-flat--brand')).not.toBeNull();
        expect(container.querySelector('.nitro-card-header-shell .ui-brand .ui-brand__icon svg')).not.toBeNull();
        expect(container.querySelector('.nitro-card-header-shell .ui-brand__title')?.textContent).toBe('Events Schedule');
        expect(container.querySelector('.nitro-card-header-shell .nitro-card-title')?.textContent).toBe('');
    });

    it('announces the running event in the top band, with the way into its room', () => {
        state.live = event(19, 'Maze night', 'Skeleton', 42);

        const container = open({ events: [state.live] });
        const band = container.querySelector('.events-schedule__band--live');

        expect(band?.textContent).toContain('Live event');
        expect(band?.textContent).toContain('Skeleton is hosting events!');
        expect(band?.textContent).toContain('Maze night');

        fireEvent.click(screen.getByText('Play'));

        expect(state.visited).toEqual([42]);
    });

    it('keeps the band, without the tint or the button, when nothing is running', () => {
        const container = open();

        expect(container.querySelector('.events-schedule__band--live')).toBeNull();
        expect(container.querySelector('.events-schedule__band')?.textContent).toContain('No event is running right now');
        expect(screen.queryByText('Play')).toBeNull();
    });

    it('heads the day with its date and how many events it holds', () => {
        const container = open({ events: [event(20, 'Floor is Lava', 'Skeleton'), event(21, 'Yelevents!', 'Yel')] });

        expect(container.querySelector('.events-schedule__date')?.textContent).toMatch(/^Today · /);
        expect(container.querySelector('.events-schedule__chip')?.textContent).toBe('2 events scheduled');

        act(() => state.onSchedule({ getParser: () => ({ from, events: [event(20, 'Floor is Lava', 'Skeleton')], canManage: false, requestCount: 0, hasRequested: false }) }));
        expect(container.querySelector('.events-schedule__chip')?.textContent).toBe('1 event scheduled');

        act(() => state.onSchedule({ getParser: () => ({ from, events: [], canManage: false, requestCount: 0, hasRequested: false }) }));
        expect(container.querySelector('.events-schedule__chip')?.textContent).toBe('No events scheduled');
    });

    it('moves between days with the two arrows, never before today', () => {
        const container = open();
        const [previous, next] = Array.from(container.querySelectorAll<HTMLButtonElement>('.events-schedule__arrow'));

        expect(previous.disabled).toBe(true);

        fireEvent.click(next);

        expect(previous.disabled).toBe(false);
        expect(container.querySelector('.events-schedule__date')?.textContent).toMatch(/^Tomorrow · /);
        expect(state.sent[state.sent.length - 1].args).toEqual([hour(24)]);
        expect(slots(container)).toHaveLength(24);
    });

    it('lays the hours still to come out as a strip of cards: time, host and title, or a free hour', () => {
        const container = open({ events: [event(20, 'Floor is Lava', 'Skeleton')] });
        const cards = slots(container);

        expect(container.querySelector('.events-schedule__strip > .events-schedule__slots')).not.toBeNull();
        expect(container.querySelectorAll('.events-schedule__strip > .events-schedule__scroll')).toHaveLength(2);
        expect(cards.map((card) => card.querySelector('.events-schedule__slot-time')?.textContent)).toEqual(['19:00', '20:00', '21:00', '22:00', '23:00']);
        expect(cards.map((card) => card.querySelector('.events-schedule__slot-label')?.textContent)).toEqual(['Now', 'Floor is Lava', 'Open', 'Open', 'Open']);
        expect(cards.map((card) => card.className.includes('events-schedule__slot--booked'))).toEqual([false, true, false, false, false]);
        expect(cards[1].querySelector('.events-schedule__slot-dot')).not.toBeNull();
        expect(cards[1].querySelector('.head')?.getAttribute('data-figure')).toBe('fig-Skeleton');
        expect(cards[0].querySelector('.events-schedule__slot-ghost')).not.toBeNull();
        expect(cards[0].querySelector('.events-schedule__slot-dot')).toBeNull();
    });

    it('always has an hour open in the detail pane: the first one, until a card is clicked', () => {
        const container = open({ events: [event(20, 'Floor is Lava', 'Skeleton')] });
        const detail = container.querySelector('.events-schedule__detail');

        expect(slots(container).map((card) => card.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false', 'false']);
        expect(detail?.textContent).toContain('19:00 – 20:00');
        expect(detail?.querySelector('.events-schedule__now')?.textContent).toBe('Now');
        expect(detail?.textContent).toContain('No event scheduled for this hour.');

        fireEvent.click(slots(container)[1]);

        expect(slots(container)[1].className).toContain('is-selected');
        expect(detail?.textContent).toContain('20:00 – 21:00');
        expect(detail?.querySelector('.events-schedule__now')).toBeNull();
        expect(detail?.textContent).toContain('Floor is Lava');
        expect(detail?.textContent).toContain('Hosted by Skeleton');
        expect(detail?.querySelector('.events-schedule__edit')).toBeNull();
    });

    it('lets staff title, retitle and delete the event of the open hour', () => {
        const container = open({ canManage: true, events: [event(20, 'Floor is Lava', 'Skeleton')] });
        const field = () => container.querySelector<HTMLInputElement>('.events-schedule__edit input.ui-input');

        expect(field()?.value).toBe('');
        expect(screen.queryByText('Delete')).toBeNull();

        fireEvent.change(field(), { target: { value: '  Maze night ' } });
        fireEvent.click(screen.getByText('Save'));

        fireEvent.click(slots(container)[1]);

        expect(field()?.value).toBe('Floor is Lava');

        fireEvent.click(screen.getByText('Delete'));

        expect(state.sent.slice(1).map((composer) => [composer.name, ...composer.args])).toEqual([
            ['save', from, hour(19), 'Maze night'],
            ['delete', from, hour(20)]
        ]);
    });

    it('takes event requests in the bottom band, and says why it does not while an event is on or one is pending', () => {
        let container = open({ requestCount: 3 });
        const band = () => Array.from(container.querySelectorAll('.events-schedule__band')).pop();

        expect(band()?.textContent).toContain('Event Requests (3)');
        expect(band()?.textContent).toContain('Ask the staff to host an event');

        fireEvent.click(screen.getByText('Request an Event'));

        expect(sentNames()).toEqual(['request', 'ask']);

        cleanup();
        container = open({ hasRequested: true });

        expect(band()?.textContent).toContain('Your request has reached the staff');
        expect(screen.getByText('Request an Event').className).toContain('is-disabled');

        cleanup();
        state.live = event(19, 'Maze night', 'Skeleton');
        container = open({ events: [state.live] });

        expect(band()?.textContent).toContain('Requests disabled while an event is ongoing');
        expect(screen.getByText('Request an Event').className).toContain('is-disabled');
    });
});
