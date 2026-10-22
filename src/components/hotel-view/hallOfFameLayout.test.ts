import { describe, expect, it } from 'vitest';
import { defaultHallOfFameSlot, HALL_OF_FAME_SLOTS, parseHallOfFameLayout, serializeHallOfFameLayout } from './hallOfFameLayout';

describe('hall of fame layout', () => {
    it('gives every rank a default slot, facing alternating like the strip', () => {
        const slots = parseHallOfFameLayout('');

        expect(slots).toHaveLength(HALL_OF_FAME_SLOTS);
        expect(slots[0]).toEqual({ x: -1, y: -1, scale: 100, direction: 2, animation: '' });
        expect(slots[1].direction).toBe(4);
        expect(serializeHallOfFameLayout(slots)).toBe('');
    });

    it('round-trips the ranks that were changed and drops the untouched tail', () => {
        const slots = parseHallOfFameLayout('');

        slots[2] = { x: 300, y: 500, scale: 150, direction: 6, animation: 'dance1' };

        const json = serializeHallOfFameLayout(slots);

        expect(JSON.parse(json)).toEqual([null, null, { x: 300, y: 500, scale: 150, direction: 6, animation: 'dance1' }]);
        expect(parseHallOfFameLayout(json)[2]).toEqual(slots[2]);
        expect(parseHallOfFameLayout(json)[3]).toEqual(defaultHallOfFameSlot(3));
    });

    it('falls back slot by slot on garbage', () => {
        expect(parseHallOfFameLayout('[not json')).toEqual(parseHallOfFameLayout(''));
        expect(parseHallOfFameLayout('{"x":1}')).toEqual(parseHallOfFameLayout(''));

        const [first] = parseHallOfFameLayout('[{"x":"10","scale":-5,"direction":9,"animation":"moonwalk"}]');

        expect(first).toEqual({ x: -1, y: -1, scale: 100, direction: 2, animation: '' });
    });
});
