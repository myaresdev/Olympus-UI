export const EVENT_SLOT_SECONDS = 3600;
export const EVENT_DAY_SECONDS = 86400;
export const EVENT_TITLE_MAX = 40;
export const EVENT_MAX_DAYS_AHEAD = 30;

export type EventSlotState = 'past' | 'live' | 'future';

/* Seconds to add to the browser clock to get the server clock. */
export const serverClockOffset = (serverNow: number, clientNowMs: number) => serverNow - Math.floor(clientNowMs / 1000);

/* Midnight, in the browser's time zone, of the day `seconds` falls in, moved by `dayOffset` days. */
export const localDayStart = (seconds: number, dayOffset = 0) => {
    const day = new Date(seconds * 1000);

    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + dayOffset);

    return Math.floor(day.getTime() / 1000);
};

/* The hour slots of the 24 hours the server answers for. */
export const daySlotStarts = (from: number) => {
    const starts: number[] = [];

    for (let start = Math.ceil(from / EVENT_SLOT_SECONDS) * EVENT_SLOT_SECONDS; start < from + EVENT_DAY_SECONDS; start += EVENT_SLOT_SECONDS) starts.push(start);

    return starts;
};

export const eventSlotState = (startsAt: number, now: number): EventSlotState => {
    if (now >= startsAt + EVENT_SLOT_SECONDS) return 'past';

    return now >= startsAt ? 'live' : 'future';
};

export const liveEvent = <T extends { startsAt: number }>(events: T[], now: number): T =>
    events.find((event) => eventSlotState(event.startsAt, now) === 'live') ?? null;

/* Same rule as the plugin: not over yet, and at most a month ahead. */
export const isSchedulableSlot = (startsAt: number, now: number) =>
    eventSlotState(startsAt, now) !== 'past' && startsAt <= now + EVENT_MAX_DAYS_AHEAD * EVENT_DAY_SECONDS;

export const formatSlotTime = (startsAt: number) => {
    const date = new Date(startsAt * 1000);

    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
};
