import { useEffect, useState } from 'react';
import { type HotelClockSync, hotelNowMs } from '../../components/hotel-view/sceneSchedule';
import { getHotelDateTimeParts } from '../../components/wired-tools/WiredCreatorTools.helpers';

// Arcturus has no hotel clock of its own: the Olympus plugin stamps 4837 with the same
// internet time and zone the landing view cycle runs on.
let hotelClock: HotelClockSync | null = null;

export const syncHotelClock = (seconds: number, timeZone: string): void => {
    if (seconds > 0) hotelClock = { seconds, timeZone, receivedAt: performance.now() };
};

/**
 * Minute of the hotel's day with the seconds as a fraction. Until a plugin that sends the
 * clock has answered, the browser's clock and zone stand in.
 */
export const getHotelMinuteOfDay = (sync: HotelClockSync | null = hotelClock, performanceNow: number = performance.now(), browserNowMs: number = Date.now()): number => {
    const hotelMs = hotelNowMs(sync, performanceNow);
    const parts = hotelMs === null ? getHotelDateTimeParts(browserNowMs, Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC') : getHotelDateTimeParts(hotelMs, sync.timeZone);

    return parts.hour * 60 + parts.minute + parts.second / 60;
};

const TICK_MS = 10000;

export const useHotelMinuteOfDay = (ticking: boolean = true): number => {
    const [minute, setMinute] = useState(() => getHotelMinuteOfDay());

    useEffect(() => {
        if (!ticking) return;

        const tick = () => setMinute(getHotelMinuteOfDay());
        const interval = window.setInterval(tick, TICK_MS);

        tick();

        return () => window.clearInterval(interval);
    }, [ticking]);

    return minute;
};
