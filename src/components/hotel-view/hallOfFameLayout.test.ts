import { describe, expect, it } from 'vitest';
import { clampHallOfFameCount, defaultHallOfFameSlot, HALL_OF_FAME_SLOTS, parseHallOfFameLayout, serializeHallOfFameLayout } from './hallOfFameLayout';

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

        expect(JSON.parse(json)).toEqual([null, null, { x: 300, y: 500, scale: 150, direction: 6, animation: 'dance1', anchor: 'left' }]);
        expect(parseHallOfFameLayout(json)[2]).toEqual(slots[2]);
        expect(parseHallOfFameLayout(json)[3]).toEqual(defaultHallOfFameSlot(3));
    });

    it('shows ten ranks unless the owner picks another size, twenty at most', () => {
        expect(clampHallOfFameCount(5)).toBe(5);
        expect(clampHallOfFameCount(20)).toBe(20);
        expect(clampHallOfFameCount(500)).toBe(HALL_OF_FAME_SLOTS);
        for (const count of [0, -3, Number.NaN, undefined as unknown as number]) expect(clampHallOfFameCount(count)).toBe(10);
        // The layout keeps a slot for every rank that may be shown.
        expect(parseHallOfFameLayout('')).toHaveLength(20);
    });

    it('falls back slot by slot on garbage', () => {
        expect(parseHallOfFameLayout('[not json')).toEqual(parseHallOfFameLayout(''));
        expect(parseHallOfFameLayout('{"x":1}')).toEqual(parseHallOfFameLayout(''));

        const [first] = parseHallOfFameLayout('[{"x":"10","scale":-5,"direction":9,"animation":"moonwalk"}]');

        expect(first).toEqual({ x: -1, y: -1, scale: 100, direction: 2, animation: '' });
    });

    it('reads a layout saved inside the centred canvas where it was drawn, then anchors it', () => {
        // x used to be measured inside a canvas centred in the screen: the same value landed
        // on a different spot of the left artwork on every aspect ratio.
        const legacy = '[{"x":131,"y":361,"scale":100,"direction":2,"animation":""},{"x":20,"y":410,"scale":100,"direction":4,"animation":"sit"}]';
        const slots = parseHallOfFameLayout(legacy, 276.4);

        expect([slots[0].x, slots[0].y, slots[1].x]).toEqual([407, 361, 296]);

        const saved = serializeHallOfFameLayout(slots);

        // Once saved the centring of the next screen no longer moves it.
        expect(parseHallOfFameLayout(saved, 370)[0].x).toBe(407);
        expect(parseHallOfFameLayout(saved, -401)[1]).toEqual(slots[1]);
        // On a screen narrower than the canvas an unsaved rank may fall off the left edge.
        expect(parseHallOfFameLayout(legacy, -100)[0].x).toBe(31);
        expect(parseHallOfFameLayout(legacy, -100)[1]).toEqual({ x: -1, y: -1, scale: 100, direction: 4, animation: 'sit' });
    });
});
