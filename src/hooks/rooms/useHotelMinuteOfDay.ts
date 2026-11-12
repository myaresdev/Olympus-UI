import type { IRoomSession } from '@olympus/renderer';
import { useEffect, useState } from 'react';
import { GetRoomSession } from '../../api';
import { getHotelDateTimeParts } from '../../components/wired-tools/WiredCreatorTools.helpers';

type HotelClock = Pick<IRoomSession, 'hotelTimeZone' | 'hotelTimeSnapshotMs' | 'hotelTimeSyncMs'>;

/**
 * Minute of the hotel's day with the seconds as a fraction. A server that does not ship the
 * hotel clock leaves the session on its 'UTC' default: then the browser's clock and zone stand in.
 */
export const getHotelMinuteOfDay = (session: HotelClock, nowMs: number = Date.now()): number => {
    const snapshotMs = Number(session?.hotelTimeSnapshotMs ?? 0);
    const syncMs = Number(session?.hotelTimeSyncMs ?? 0);
    const hasHotelClock = snapshotMs > 0 && syncMs > 0;
    const hotelNowMs = hasHotelClock ? snapshotMs + Math.max(0, nowMs - syncMs) : nowMs;
    const timeZone = (hasHotelClock && typeof session?.hotelTimeZone === 'string' && session.hotelTimeZone) || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const parts = getHotelDateTimeParts(hotelNowMs, timeZone);

    return parts.hour * 60 + parts.minute + parts.second / 60;
};

const TICK_MS = 10000;

export const useHotelMinuteOfDay = (ticking: boolean = true): number => {
    const [minute, setMinute] = useState(() => getHotelMinuteOfDay(GetRoomSession()));

    useEffect(() => {
        if (!ticking) return;

        const tick = () => setMinute(getHotelMinuteOfDay(GetRoomSession()));
        const interval = window.setInterval(tick, TICK_MS);

        tick();

        return () => window.clearInterval(interval);
    }, [ticking]);

    return minute;
};
