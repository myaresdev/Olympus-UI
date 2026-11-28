// Day/night cycle for the stage background: a list of clock windows in the hotel's time
// zone, each carrying a background in the same serialization as `backgroundUrl`
// (image URL, #hex colour or linear-gradient). Travels in `backgroundSchedule` as JSON.
export interface SceneScheduleWindow {
    /** "HH:MM", 24-hour clock, in the hotel time zone. */
    from: string;
    to: string;
    background: string;
}

const CLOCK = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export const MINUTES_PER_DAY = 24 * 60;

export const parseClockTime = (value: string): number | null => {
    const match = CLOCK.exec(value.trim());

    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

export const formatClockTime = (minutes: number): string => {
    const wrapped = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;

    return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
};

/** A window may cross midnight (22:00 → 06:00); identical bounds cover the whole day. */
export const isWithinWindow = (minutes: number, window: SceneScheduleWindow): boolean => {
    const from = parseClockTime(window.from);
    const to = parseClockTime(window.to);

    if (from === null || to === null) return false;
    if (from === to) return true;
    if (from < to) return minutes >= from && minutes < to;

    return minutes >= from || minutes < to;
};

/** Tolerant of anything: a hand-edited or truncated value keeps the well-formed windows only. */
export const parseSceneSchedule = (json: string): SceneScheduleWindow[] => {
    let entries: unknown[] = [];

    try {
        const parsed = json ? JSON.parse(json) : [];

        if (Array.isArray(parsed)) entries = parsed;
    } catch {
        entries = [];
    }

    return entries.flatMap((entry) => {
        if (!entry || typeof entry !== 'object') return [];

        const raw = entry as Record<string, unknown>;

        if (typeof raw.from !== 'string' || typeof raw.to !== 'string') return [];
        if (parseClockTime(raw.from) === null || parseClockTime(raw.to) === null) return [];

        return [{ from: raw.from.trim(), to: raw.to.trim(), background: typeof raw.background === 'string' ? raw.background : '' }];
    });
};

export const serializeSceneSchedule = (windows: SceneScheduleWindow[]): string => (windows.length ? JSON.stringify(windows) : '');

/** The first window containing the hotel time wins; -1 outside every window or without a hotel clock. */
export const activeScheduleIndex = (schedule: SceneScheduleWindow[], hotelMinutes: number | null): number =>
    hotelMinutes === null ? -1 : schedule.findIndex((window) => isWithinWindow(hotelMinutes, window));

/** Outside every window the base background shows. */
export const resolveScheduledBackground = (backgroundUrl: string, schedule: SceneScheduleWindow[], hotelMinutes: number | null): string => {
    const active = schedule[activeScheduleIndex(schedule, hotelMinutes)];

    return active ? active.background : backgroundUrl;
};

/** Suggests the next window: starts where the last one ends, lasts until the first one starts (or 6 h). */
export const nextScheduleWindow = (schedule: SceneScheduleWindow[], background: string): SceneScheduleWindow => {
    if (!schedule.length) return { from: '21:00', to: '06:00', background };

    const last = schedule[schedule.length - 1];
    const from = parseClockTime(last.to) ?? 0;
    const firstStart = parseClockTime(schedule[0].from) ?? from;
    const to = firstStart !== from ? firstStart : from + 6 * 60;

    return { from: formatClockTime(from), to: formatClockTime(to), background };
};

const minuteFormatters = new Map<string, Intl.DateTimeFormat>();

/** Minutes since midnight of `epochMs` in `timeZone`; an unknown zone falls back to the browser's. */
export const minutesOfDayInZone = (epochMs: number, timeZone: string): number => {
    let formatter = minuteFormatters.get(timeZone);

    if (!formatter) {
        try {
            formatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(timeZone ? { timeZone } : {}) });
        } catch {
            formatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
        }

        minuteFormatters.set(timeZone, formatter);
    }

    const parts = formatter.formatToParts(new Date(epochMs));
    const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
    const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);

    return (hour % 24) * 60 + minute;
};

// The plugin stamps every landing packet with internet time (NTP) and the hotel zone. The
// client never reads its own wall clock for the schedule: it counts elapsed time with the
// monotonic performance clock from the moment the packet arrived.
export interface HotelClockSync {
    /** Unix epoch seconds in the packet; 0 from a plugin that predates the schedule. */
    seconds: number;
    timeZone: string;
    /** performance.now() when the packet was handled. */
    receivedAt: number;
}

export const hotelNowMs = (sync: HotelClockSync | null, performanceNow: number): number | null => {
    if (!sync || sync.seconds <= 0) return null;

    return sync.seconds * 1000 + (performanceNow - sync.receivedAt);
};

export const hotelMinutesOfDay = (sync: HotelClockSync | null, performanceNow: number): number | null => {
    const now = hotelNowMs(sync, performanceNow);

    return now === null ? null : minutesOfDayInZone(now, sync.timeZone);
};
