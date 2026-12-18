import { describe, expect, it } from 'vitest';
import { askEntryRoom, takeEntryRoom } from './entryRoom';

describe('entry room', () => {
    it('is asked for once, until the hotel takes it', () => {
        expect(takeEntryRoom()).toBe(false);

        askEntryRoom();
        askEntryRoom();

        expect(takeEntryRoom()).toBe(true);
        expect(takeEntryRoom()).toBe(false);
    });
});
