import { describe, expect, it } from 'vitest';
import { getHotelMinuteOfDay } from './useHotelMinuteOfDay';

describe('getHotelMinuteOfDay', () => {
    // 2026-01-15 12:30:30 UTC
    const noonUtc = Date.UTC(2026, 0, 15, 12, 30, 30);

    it('reads the hotel clock in the hotel time zone, seconds as a fraction', () => {
        const session = { hotelTimeZone: 'Europe/Rome', hotelTimeSnapshotMs: noonUtc, hotelTimeSyncMs: 1000 };

        expect(getHotelMinuteOfDay(session, 1000)).toBe(13 * 60 + 30.5);
        expect(getHotelMinuteOfDay({ ...session, hotelTimeZone: 'UTC' }, 1000)).toBe(12 * 60 + 30.5);
    });

    it('moves on with the time elapsed since the room data arrived', () => {
        const session = { hotelTimeZone: 'UTC', hotelTimeSnapshotMs: noonUtc, hotelTimeSyncMs: 1000 };

        expect(getHotelMinuteOfDay(session, 1000 + 90_000)).toBe(12 * 60 + 32);
    });

    it('falls back on the browser clock without a hotel clock', () => {
        const local = new Date(noonUtc);
        const expected = local.getHours() * 60 + local.getMinutes() + local.getSeconds() / 60;

        expect(getHotelMinuteOfDay(null, noonUtc)).toBe(expected);
        expect(getHotelMinuteOfDay({ hotelTimeZone: '', hotelTimeSnapshotMs: 0, hotelTimeSyncMs: 0 }, noonUtc)).toBe(expected);
        // What a session looks like on a server that never sends the clock: zone defaulted, no snapshot.
        expect(getHotelMinuteOfDay({ hotelTimeZone: 'UTC', hotelTimeSnapshotMs: undefined, hotelTimeSyncMs: noonUtc }, noonUtc)).toBe(expected);
    });
});
