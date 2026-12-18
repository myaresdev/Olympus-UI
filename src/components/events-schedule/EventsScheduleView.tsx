import {
    AddLinkEventTracker,
    AskForEventComposer,
    DeleteScheduledEventComposer,
    EventsScheduleEvent,
    ILinkEventTracker,
    IScheduledEvent,
    RemoveLinkEventTracker,
    RequestEventsScheduleComposer,
    SaveScheduledEventComposer
} from '@olympus/renderer';
import { FC, useEffect, useMemo, useRef, useState } from 'react';
import { FaCalendarAlt, FaChevronLeft, FaChevronRight, FaPlay } from 'react-icons/fa';
import {
    daySlotStarts,
    EVENT_MAX_DAYS_AHEAD,
    EVENT_SLOT_SECONDS,
    EVENT_TITLE_MAX,
    eventSlotState,
    formatSlotTime,
    isSchedulableSlot,
    localDayStart,
    localizeWithFallback,
    SendMessageComposer,
    TryVisitRoom
} from '../../api';
import { Button, LayoutAvatarHeadTileView } from '../../common';
import { useMessageEvent, useUpcomingEvents } from '../../hooks';
import { NitroCard } from '../../layout';

const dayLabel = (from: number, dayOffset: number) => {
    const date = new Date(from * 1000).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

    if (dayOffset === 0) return `${localizeWithFallback('events.schedule.today', 'Today')} · ${date}`;
    if (dayOffset === 1) return `${localizeWithFallback('events.schedule.tomorrow', 'Tomorrow')} · ${date}`;

    return date;
};

const countLabel = (count: number) => {
    if (count === 0) return localizeWithFallback('events.schedule.count.none', 'No events scheduled');
    if (count === 1) return localizeWithFallback('events.schedule.count.one', '1 event scheduled');

    return localizeWithFallback('events.schedule.count', '%count% events scheduled', ['count'], [count.toString()]);
};

export const EventsScheduleView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [dayOffset, setDayOffset] = useState(0);
    const [dayEvents, setDayEvents] = useState<IScheduledEvent[]>([]);
    const [canManage, setCanManage] = useState(false);
    const [requestCount, setRequestCount] = useState(0);
    const [hasRequested, setHasRequested] = useState(false);
    const [selected, setSelected] = useState(0);
    const [title, setTitle] = useState('');
    const slotsRef = useRef<HTMLDivElement>(null);
    const { events: upcoming, live, serverNow } = useUpcomingEvents();

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                switch (url.split('/')[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((value) => !value);
                        return;
                }
            },
            eventUrlPrefix: 'events-schedule/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    const today = localDayStart(serverNow);
    const from = useMemo(() => localDayStart(today, dayOffset), [today, dayOffset]);

    // `upcoming` is replaced whenever staff edits the calendar, so every open window follows the change.
    useEffect(() => {
        if (isVisible) SendMessageComposer(new RequestEventsScheduleComposer(from));
    }, [isVisible, from, upcoming]);

    useMessageEvent<EventsScheduleEvent>(EventsScheduleEvent, (event) => {
        const parser = event.getParser();

        if (parser.from !== from) return;

        setDayEvents([...parser.events]);
        setCanManage(parser.canManage);
        setRequestCount(parser.requestCount);
        setHasRequested(parser.hasRequested);
    });

    const eventsByStart = useMemo(() => new Map(dayEvents.map((event) => [event.startsAt, event])), [dayEvents]);
    const slots = useMemo(() => daySlotStarts(from).filter((startsAt) => eventSlotState(startsAt, serverNow) !== 'past'), [from, serverNow]);
    // An hour is always open in the detail pane: the one clicked, or the first of the day still to come.
    const active = slots.includes(selected) ? selected : (slots[0] ?? 0);
    const activeEvent = eventsByStart.get(active) ?? null;
    const savedTitle = activeEvent?.title ?? '';

    useEffect(() => {
        setSelected(0);

        if (slotsRef.current) slotsRef.current.scrollLeft = 0;
    }, [from]);

    // Keyed on the saved title, not on the event object: the list is refreshed while staff is typing.
    useEffect(() => {
        setTitle(savedTitle);
    }, [active, savedTitle]);

    if (!isVisible) return null;

    const canEditActive = canManage && active > 0 && isSchedulableSlot(active, serverNow);
    const scrollSlots = (pages: number) => slotsRef.current?.scrollBy?.({ left: pages * slotsRef.current.clientWidth, behavior: 'smooth' });
    const requestNote = live
        ? localizeWithFallback('events.schedule.requests.live', 'Requests disabled while an event is ongoing')
        : hasRequested
          ? localizeWithFallback('events.schedule.requests.sent', 'Your request has reached the staff')
          : localizeWithFallback('events.schedule.requests.hint', 'Ask the staff to host an event');

    return (
        <NitroCard className="events-schedule ui-flat ui-flat--brand w-[580px] max-w-[96vw]" uniqueKey="events-schedule">
            <NitroCard.Header headerText="" onCloseClick={() => setIsVisible(false)}>
                <div className="ui-brand">
                    <div className="ui-brand__icon">
                        <FaCalendarAlt size={22} />
                    </div>
                    <div className="ui-brand__copy">
                        <span className="ui-brand__title">{localizeWithFallback('events.schedule.title', 'Events Schedule')}</span>
                    </div>
                </div>
            </NitroCard.Header>
            <NitroCard.Content>
                <div className={`ui-pane events-schedule__band${live ? ' events-schedule__band--live' : ''}`}>
                    <div className="events-schedule__copy">
                        <span className="ui-eyebrow">{localizeWithFallback('events.schedule.live', 'Live event')}</span>
                        {live ? (
                            <>
                                <span className="events-schedule__title">
                                    {localizeWithFallback('events.pill.live', '%host% is hosting events!', ['host'], [live.hostName])}
                                </span>
                                <span className="ui-note">{live.title}</span>
                            </>
                        ) : (
                            <span className="ui-note">{localizeWithFallback('events.schedule.live.none', 'No event is running right now')}</span>
                        )}
                    </div>
                    {live && (
                        <Button variant="success" size="md" disabled={live.roomId <= 0} onClick={() => TryVisitRoom(live.roomId)}>
                            <FaPlay />
                            {localizeWithFallback('events.schedule.play', 'Play')}
                        </Button>
                    )}
                </div>
                <div className="ui-pane events-schedule__band">
                    <div className="events-schedule__copy">
                        <span className="events-schedule__date">{dayLabel(from, dayOffset)}</span>
                        <span className="events-schedule__chip">{countLabel(dayEvents.length)}</span>
                    </div>
                    <div className="events-schedule__nav">
                        <button
                            type="button"
                            className="ui-pill events-schedule__arrow"
                            disabled={dayOffset <= 0}
                            onClick={() => setDayOffset((value) => Math.max(0, value - 1))}
                        >
                            <FaChevronLeft />
                        </button>
                        <button
                            type="button"
                            className="ui-pill events-schedule__arrow"
                            disabled={dayOffset >= EVENT_MAX_DAYS_AHEAD}
                            onClick={() => setDayOffset((value) => Math.min(EVENT_MAX_DAYS_AHEAD, value + 1))}
                        >
                            <FaChevronRight />
                        </button>
                    </div>
                </div>
                <div className="events-schedule__strip">
                    <button type="button" className="events-schedule__scroll" onClick={() => scrollSlots(-1)}>
                        <FaChevronLeft />
                    </button>
                    <div
                        ref={slotsRef}
                        className="events-schedule__slots"
                        onWheel={(event) => {
                            event.currentTarget.scrollLeft += event.deltaY;
                        }}
                    >
                        {slots.map((startsAt) => {
                            const event = eventsByStart.get(startsAt) ?? null;
                            const emptyLabel =
                                eventSlotState(startsAt, serverNow) === 'live'
                                    ? localizeWithFallback('events.schedule.now', 'Now')
                                    : localizeWithFallback('events.schedule.open', 'Open');

                            return (
                                <button
                                    key={startsAt}
                                    type="button"
                                    className={`events-schedule__slot${event ? ' events-schedule__slot--booked' : ''}${active === startsAt ? ' is-selected' : ''}`}
                                    aria-pressed={active === startsAt}
                                    title={event?.title}
                                    onClick={() => setSelected(startsAt)}
                                >
                                    <span className="events-schedule__slot-top">
                                        <span className="events-schedule__slot-time">{formatSlotTime(startsAt)}</span>
                                        {event && <span className="events-schedule__slot-dot" />}
                                    </span>
                                    {event ? (
                                        <LayoutAvatarHeadTileView figure={event.hostFigure} size={44} className="events-schedule__slot-head" />
                                    ) : (
                                        <span className="events-schedule__slot-ghost" />
                                    )}
                                    <span className={`events-schedule__slot-label${event ? '' : ' events-schedule__slot-label--muted'}`}>
                                        {event ? event.title : emptyLabel}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <button type="button" className="events-schedule__scroll" onClick={() => scrollSlots(1)}>
                        <FaChevronRight />
                    </button>
                </div>
                <div className="ui-pane events-schedule__detail">
                    <div className="events-schedule__detail-head">
                        <span className="events-schedule__title">
                            {formatSlotTime(active)} – {formatSlotTime(active + EVENT_SLOT_SECONDS)}
                        </span>
                        {eventSlotState(active, serverNow) === 'live' && (
                            <span className="events-schedule__now">{localizeWithFallback('events.schedule.now', 'Now')}</span>
                        )}
                    </div>
                    {activeEvent ? (
                        <div className="events-schedule__event">
                            <LayoutAvatarHeadTileView figure={activeEvent.hostFigure} size={40} />
                            <div className="events-schedule__copy">
                                <span className="events-schedule__title">{activeEvent.title}</span>
                                <span className="ui-note">
                                    {localizeWithFallback('events.schedule.host', 'Hosted by %host%', ['host'], [activeEvent.hostName])}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <span className="ui-note">{localizeWithFallback('events.schedule.slot.empty', 'No event scheduled for this hour.')}</span>
                    )}
                    {canEditActive && (
                        <div className="events-schedule__edit">
                            <span className="ui-eyebrow">
                                {localizeWithFallback('events.schedule.edit', 'Event at %time%, in the room you are in', ['time'], [formatSlotTime(active)])}
                            </span>
                            <div className="events-schedule__edit-row">
                                <input
                                    type="text"
                                    className="ui-input"
                                    maxLength={EVENT_TITLE_MAX}
                                    placeholder={localizeWithFallback('events.schedule.edit.title', 'Event title')}
                                    value={title}
                                    onChange={(event) => setTitle(event.target.value)}
                                />
                                <Button
                                    variant="success"
                                    disabled={!title.trim().length}
                                    onClick={() => SendMessageComposer(new SaveScheduledEventComposer(from, active, title.trim()))}
                                >
                                    {localizeWithFallback('events.schedule.edit.save', 'Save')}
                                </Button>
                                {activeEvent && (
                                    <Button variant="danger" onClick={() => SendMessageComposer(new DeleteScheduledEventComposer(from, active))}>
                                        {localizeWithFallback('events.schedule.edit.delete', 'Delete')}
                                    </Button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
                <div className="ui-pane events-schedule__band">
                    <div className="events-schedule__copy">
                        <span className="events-schedule__title">
                            {localizeWithFallback('events.schedule.requests', 'Event Requests (%count%)', ['count'], [requestCount.toString()])}
                        </span>
                        <span className="ui-note">{requestNote}</span>
                    </div>
                    <Button variant="primary" size="md" disabled={!!live || hasRequested} onClick={() => SendMessageComposer(new AskForEventComposer(from))}>
                        {localizeWithFallback('events.schedule.request', 'Request an Event')}
                    </Button>
                </div>
            </NitroCard.Content>
        </NitroCard>
    );
};
