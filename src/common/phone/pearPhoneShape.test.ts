import { describe, expect, it } from 'vitest';
import { CAPTURE_SIZE, FRAME_LEFT, FRAME_TOP, PEAR_OUTLINE, PHONE_BEZEL, PHONE_HEIGHT, PHONE_RING, PHONE_WIDTH, pearClipPath, pearPath, pearSideButtons } from './pearPhoneShape';

const numbers = (text: string) => text.match(/-?\d+(?:\.\d+)?/g).map(Number);

/* flatten the cubic segments of the path into a polygon */
const polygon = (path: string, steps = 12): Array<[number, number]> => {
    const [mx, my] = numbers(path.match(/M ([^C]+)/)[1]);
    let current: [number, number] = [mx, my];
    const points: Array<[number, number]> = [];

    for (const match of path.matchAll(/C ([^CZ]+)/g)) {
        const [x1, y1, x2, y2, x, y] = numbers(match[1]);

        for (let step = 1; step <= steps; step++) {
            const t = step / steps;
            const u = 1 - t;

            points.push([
                u * u * u * current[0] + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x,
                u * u * u * current[1] + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y
            ]);
        }

        current = [x, y];
    }

    return points;
};

const spanAt = (points: Array<[number, number]>, y: number): [number, number] => {
    const xs: number[] = [];

    for (let index = 0; index < points.length; index++) {
        const [x1, y1] = points[index];
        const [x2, y2] = points[(index + 1) % points.length];

        if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
    }

    return [Math.min(...xs), Math.max(...xs)];
};

describe('pear phone outline', () => {
    const path = pearPath(PHONE_WIDTH, PHONE_HEIGHT);
    const points = polygon(path);

    it('is one closed spline through every outline point, scaled to the phone box', () => {
        expect(path.startsWith('M ')).toBe(true);
        expect(path.endsWith(' Z')).toBe(true);
        expect([...path.matchAll(/C /g)]).toHaveLength(PEAR_OUTLINE.length);
        expect(pearClipPath()).toBe(`path('${path}')`);

        for (const [x, y] of points) {
            expect(x).toBeGreaterThanOrEqual(-0.5);
            expect(x).toBeLessThanOrEqual(PHONE_WIDTH + 0.5);
            expect(y).toBeGreaterThanOrEqual(-0.5);
            expect(y).toBeLessThanOrEqual(PHONE_HEIGHT + 0.5);
        }
    });

    it('is a pear, not a bulb: neck left of centre, belly widest below the middle', () => {
        const [neckLeft, neckRight] = spanAt(points, PHONE_HEIGHT * 0.06);
        const neckCentre = (neckLeft + neckRight) / 2;
        const widths = [0.3, 0.45, 0.6, 0.75].map((ratio) => spanAt(points, PHONE_HEIGHT * ratio));

        expect(neckCentre).toBeLessThan(PHONE_WIDTH * 0.45);
        expect(neckRight - neckLeft).toBeLessThan(PHONE_WIDTH * 0.4);
        // the upper section leans to the left of the box, the belly is centred
        expect((widths[0][0] + widths[0][1]) / 2).toBeLessThan(PHONE_WIDTH * 0.47);
        expect((widths[2][0] + widths[2][1]) / 2).toBeCloseTo(PHONE_WIDTH / 2, -1);
        // widest section sits in the lower half
        expect(widths[2][1] - widths[2][0]).toBeGreaterThan(widths[0][1] - widths[0][0]);
        expect(widths[2][1] - widths[2][0]).toBeGreaterThan(PHONE_WIDTH * 0.95);
    });

    it('keeps the 1:1 capture frame inside the outline with room for the ring and the controls', () => {
        const margin = PHONE_RING + PHONE_BEZEL + 6;

        for (const y of [FRAME_TOP, FRAME_TOP + CAPTURE_SIZE / 2, FRAME_TOP + CAPTURE_SIZE]) {
            const [left, right] = spanAt(points, y);

            expect(FRAME_LEFT).toBeGreaterThan(left + margin);
            expect(FRAME_LEFT + CAPTURE_SIZE).toBeLessThan(right - margin);
        }

        // counter line plus the 80 px control row below the frame
        expect(FRAME_TOP + CAPTURE_SIZE).toBeLessThanOrEqual(PHONE_HEIGHT - 22 - 80 - 12);
    });

    it('scales with the requested box', () => {
        const half = polygon(pearPath(PHONE_WIDTH / 2, PHONE_HEIGHT / 2));

        for (let index = 0; index < half.length; index++) {
            expect(half[index][0]).toBeCloseTo(points[index][0] / 2, 1);
            expect(half[index][1]).toBeCloseTo(points[index][1] / 2, 1);
        }
    });
});

describe('side buttons', () => {
    it('sit on the flanks, just outside the outline, along its slope', () => {
        const buttons = pearSideButtons(PHONE_WIDTH, PHONE_HEIGHT);
        const points = polygon(pearPath(PHONE_WIDTH, PHONE_HEIGHT));

        expect(buttons).toHaveLength(3);

        for (const button of buttons) {
            const [left, right] = spanAt(points, button.y);
            const onLeftFlank = button.x < PHONE_WIDTH / 2;

            // centre line of the key lies 2..5 px outside the outline
            expect(onLeftFlank ? left - button.x : button.x - right).toBeGreaterThan(1.5);
            expect(onLeftFlank ? left - button.x : button.x - right).toBeLessThan(6);
            // the flanks are steep there: the key is rotated between 45 and 90 degrees
            expect(Math.abs(Math.sin((button.angle * Math.PI) / 180))).toBeGreaterThan(0.7);
        }
    });
});
