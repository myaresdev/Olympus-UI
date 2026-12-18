import { IScheduledEvent, RequestUpcomingEventsComposer, UpcomingEventsEvent } from '@olympus/renderer';
import { useEffect, useMemo, useState } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { liveEvent, SendMessageComposer, serverClockOffset } from '../../api';
import { useMessageEvent } from '../events';

const REFRESH_MS = 5 * 60 * 1000;
const TICK_MS = 15 * 1000;

const browserNow = () => Math.floor(Date.now() / 1000);

// The events of the next 24 hours, pushed by the plugin at login and whenever staff edits the calendar.
// Shared so the pill under the purse and the calendar window read the same list and the same clock.
const useUpcomingEventsState = () => {
    const [events, setEvents] = useState<IScheduledEvent[]>([]);
    const [clockOffset, setClockOffset] = useState(0);
    const [now, setNow] = useState(browserNow);

    useMessageEvent<UpcomingEventsEvent>(UpcomingEventsEvent, (event) => {
        const parser = event.getParser();

        setEvents([...parser.events]);
        setClockOffset(serverClockOffset(parser.serverNow, Date.now()));
        setNow(browserNow());
    });

    useEffect(() => {
        SendMessageComposer(new RequestUpcomingEventsComposer());

        const refresh = setInterval(() => SendMessageComposer(new RequestUpcomingEventsComposer()), REFRESH_MS);
        const tick = setInterval(() => setNow(browserNow()), TICK_MS);

        return () => {
            clearInterval(refresh);
            clearInterval(tick);
        };
    }, []);

    const serverNow = now + clockOffset;
    const live = useMemo(() => liveEvent(events, serverNow), [events, serverNow]);

    return { events, live, serverNow };
};

export const useUpcomingEvents = () => useSharedHook(useUpcomingEventsState);

registerSharedHook(useUpcomingEventsState);
