import { describe, expect, it } from 'vitest';
import {
    daySlotStarts,
    EVENT_DAY_SECONDS,
    EVENT_MAX_DAYS_AHEAD,
    eventSlotState,
    formatSlotTime,
    isSchedulableSlot,
    liveEvent,
    localDayStart,
    serverClockOffset
} from './EventsSchedule';

describe('events schedule', () => {
    const noon = Math.floor(new Date(2026, 11, 7, 12, 30, 0).getTime() / 1000);

    it('measures how far the browser clock is from the server clock', () => {
        expect(serverClockOffset(1000, 990_400)).toBe(10);
        expect(serverClockOffset(1000, 1_005_999)).toBe(-5);
    });

    it('finds local midnight and moves by whole days', () => {
        const start = localDayStart(noon);

        expect(new Date(start * 1000).getHours()).toBe(0);
        expect(new Date(start * 1000).getDate()).toBe(7);
        expect(new Date(localDayStart(noon, 1) * 1000).getDate()).toBe(8);
        expect(new Date(localDayStart(noon, 30) * 1000).getMonth()).toBe(0);
    });

    it('lists the 24 hour slots of a day', () => {
        const slots = daySlotStarts(7200);

        expect(slots).toHaveLength(24);
        expect(slots[0]).toBe(7200);
        expect(slots[23]).toBe(7200 + 23 * 3600);
    });

    it('starts at the next full hour when the day does not start on one', () => {
        expect(daySlotStarts(1800)[0]).toBe(3600);
    });

    it('tells past, live and future slots apart', () => {
        expect(eventSlotState(3600, 3599)).toBe('future');
        expect(eventSlotState(3600, 3600)).toBe('live');
        expect(eventSlotState(3600, 7199)).toBe('live');
        expect(eventSlotState(3600, 7200)).toBe('past');
    });

    it('picks the event that is running', () => {
        const events = [{ startsAt: 3600 }, { startsAt: 7200 }];

        expect(liveEvent(events, 8000)).toBe(events[1]);
        expect(liveEvent(events, 100)).toBeNull();
        expect(liveEvent([], 8000)).toBeNull();
    });

    it('allows scheduling the running hour and up to a month ahead', () => {
        expect(isSchedulableSlot(3600, 7199)).toBe(true);
        expect(isSchedulableSlot(3600, 7200)).toBe(false);
        expect(isSchedulableSlot(EVENT_MAX_DAYS_AHEAD * EVENT_DAY_SECONDS, 0)).toBe(true);
        expect(isSchedulableSlot(EVENT_MAX_DAYS_AHEAD * EVENT_DAY_SECONDS + 3600, 0)).toBe(false);
    });

    it('prints the slot time on the local clock', () => {
        expect(formatSlotTime(Math.floor(new Date(2026, 11, 7, 9, 0, 0).getTime() / 1000))).toBe('09:00');
        expect(formatSlotTime(Math.floor(new Date(2026, 11, 7, 21, 0, 0).getTime() / 1000))).toBe('21:00');
    });
});
