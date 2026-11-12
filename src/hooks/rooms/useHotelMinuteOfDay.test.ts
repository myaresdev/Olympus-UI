import { afterEach, describe, expect, it, vi } from 'vitest';
import { getHotelMinuteOfDay, syncHotelClock } from './useHotelMinuteOfDay';

describe('getHotelMinuteOfDay', () => {
    // 2026-01-15 12:30:30 UTC
    const noonUtc = Date.UTC(2026, 0, 15, 12, 30, 30);
    const sync = { seconds: noonUtc / 1000, timeZone: 'Europe/Rome', receivedAt: 5000 };

    afterEach(() => vi.restoreAllMocks());

    it('reads the plugin clock in the hotel time zone, seconds as a fraction', () => {
        expect(getHotelMinuteOfDay(sync, 5000)).toBe(13 * 60 + 30.5);
        expect(getHotelMinuteOfDay({ ...sync, timeZone: 'UTC' }, 5000)).toBe(12 * 60 + 30.5);
    });

    it('moves on with the monotonic time elapsed since the packet, whatever the PC clock says', () => {
        expect(getHotelMinuteOfDay({ ...sync, timeZone: 'UTC' }, 5000 + 90_000, 0)).toBe(12 * 60 + 32);
    });

    it('falls back on the browser clock until a plugin has sent the hotel clock', () => {
        const local = new Date(noonUtc);
        const expected = local.getHours() * 60 + local.getMinutes() + local.getSeconds() / 60;

        expect(getHotelMinuteOfDay(null, 0, noonUtc)).toBe(expected);
        expect(getHotelMinuteOfDay({ seconds: 0, timeZone: '', receivedAt: 0 }, 0, noonUtc)).toBe(expected);
    });

    it('keeps the last clock a packet carried and ignores an empty one', () => {
        vi.spyOn(performance, 'now').mockReturnValue(1000);

        syncHotelClock(noonUtc / 1000, 'UTC');
        syncHotelClock(0, '');

        expect(getHotelMinuteOfDay(undefined, 1000, 0)).toBe(12 * 60 + 30.5);
    });
});
