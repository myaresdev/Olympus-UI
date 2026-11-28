import { describe, expect, it } from 'vitest';
import { activeScheduleIndex, formatClockTime, hotelMinutesOfDay, hotelNowMs, isWithinWindow, minutesOfDayInZone, nextScheduleWindow, parseClockTime, parseSceneSchedule, resolveScheduledBackground, serializeSceneSchedule } from './sceneSchedule';

const night = { from: '21:00', to: '06:00', background: '#0b1c3d' };
const day = { from: '06:00', to: '18:00', background: 'linear-gradient(180deg, #8fd3ff, #27afcf)' };
const dusk = { from: '18:00', to: '21:00', background: '${images.url}/reception/sunset.png' };

describe('scene schedule', () => {
    it('parses and formats clock times on a 24-hour dial', () => {
        expect(parseClockTime('06:30')).toBe(390);
        expect(parseClockTime('23:59')).toBe(1439);
        expect(parseClockTime('24:00')).toBeNull();
        expect(parseClockTime('6')).toBeNull();
        expect(formatClockTime(390)).toBe('06:30');
        expect(formatClockTime(1440 + 15)).toBe('00:15');
    });

    it('matches windows that cross midnight and treats equal bounds as all day', () => {
        expect(isWithinWindow(22 * 60, night)).toBe(true);
        expect(isWithinWindow(3 * 60, night)).toBe(true);
        expect(isWithinWindow(6 * 60, night)).toBe(false);
        expect(isWithinWindow(12 * 60, day)).toBe(true);
        expect(isWithinWindow(18 * 60, day)).toBe(false);
        expect(isWithinWindow(5, { from: '09:00', to: '09:00', background: '' })).toBe(true);
    });

    it('round-trips a schedule and drops malformed windows', () => {
        const json = serializeSceneSchedule([day, dusk, night]);

        expect(parseSceneSchedule(json)).toEqual([day, dusk, night]);
        expect(serializeSceneSchedule([])).toBe('');
        expect(parseSceneSchedule('')).toEqual([]);
        expect(parseSceneSchedule('[not json')).toEqual([]);
        expect(parseSceneSchedule('{"from":"06:00","to":"18:00"}')).toEqual([]);
        expect(parseSceneSchedule('[{"from":"25:00","to":"18:00","background":"#fff"},{"from":"06:00","to":"18:00"},7]')).toEqual([{ from: '06:00', to: '18:00', background: '' }]);
    });

    it('resolves the first matching window and falls back to the base background', () => {
        const schedule = [day, dusk, night];

        expect(resolveScheduledBackground('#27afcf', schedule, 12 * 60)).toBe(day.background);
        expect(resolveScheduledBackground('#27afcf', schedule, 19 * 60)).toBe(dusk.background);
        expect(resolveScheduledBackground('#27afcf', schedule, 2 * 60)).toBe(night.background);
        expect(resolveScheduledBackground('#27afcf', [night], 12 * 60)).toBe('#27afcf');
        expect(resolveScheduledBackground('#27afcf', schedule, null)).toBe('#27afcf');
        expect(resolveScheduledBackground('#27afcf', [day, { from: '10:00', to: '11:00', background: '#000' }], 10 * 60 + 30)).toBe(day.background);
    });

    it('tells which window is on air, so the editor opens on it', () => {
        const schedule = [day, dusk, night];

        expect(activeScheduleIndex(schedule, 4 * 60 + 7)).toBe(2);
        expect(activeScheduleIndex(schedule, 12 * 60)).toBe(0);
        expect(activeScheduleIndex([night], 12 * 60)).toBe(-1);
        expect(activeScheduleIndex(schedule, null)).toBe(-1);
        expect(activeScheduleIndex([], 12 * 60)).toBe(-1);
    });

    it('suggests the next window starting where the last one ends', () => {
        expect(nextScheduleWindow([], '#000')).toEqual({ from: '21:00', to: '06:00', background: '#000' });
        expect(nextScheduleWindow([day], '#000')).toEqual({ from: '18:00', to: '06:00', background: '#000' });
        expect(nextScheduleWindow([day, dusk, night], '#000')).toEqual({ from: '06:00', to: '12:00', background: '#000' });
    });

    it('reads the hotel time in the hotel zone, not the browser zone', () => {
        // 2026-10-24T08:00:00Z: Rome is UTC+2 (CEST), Tokyo UTC+9.
        const epochMs = Date.UTC(2026, 9, 24, 8, 0, 0);

        expect(minutesOfDayInZone(epochMs, 'Europe/Rome')).toBe(10 * 60);
        expect(minutesOfDayInZone(epochMs, 'Asia/Tokyo')).toBe(17 * 60);
        expect(minutesOfDayInZone(epochMs, 'UTC')).toBe(8 * 60);
        expect(minutesOfDayInZone(epochMs, 'Not/AZone')).toBe(minutesOfDayInZone(epochMs, ''));
    });

    it('advances the packet time with the monotonic clock and ignores a plugin without a clock', () => {
        const sync = { seconds: 1792828800, timeZone: 'Europe/Rome', receivedAt: 5000 };

        expect(hotelNowMs(sync, 5000)).toBe(1792828800000);
        expect(hotelNowMs(sync, 65000)).toBe(1792828860000);
        expect(hotelMinutesOfDay(sync, 5000)).toBe(10 * 60);
        expect(hotelMinutesOfDay(sync, 5000 + 50 * 60 * 1000)).toBe(10 * 60 + 50);
        expect(hotelNowMs({ seconds: 0, timeZone: '', receivedAt: 0 }, 1000)).toBeNull();
        expect(hotelMinutesOfDay(null, 1000)).toBeNull();
    });
});
