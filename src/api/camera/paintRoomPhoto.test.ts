import { describe, expect, it } from 'vitest';
import { photoBackingPlan } from './paintRoomPhoto';

describe('photoBackingPlan', () => {
    it('draws straight to the backing store at an integer ratio', () => {
        expect(photoBackingPlan(320, 1)).toEqual({ device: 320, integer: 320 });
        expect(photoBackingPlan(320, 2)).toEqual({ device: 640, integer: 640 });
    });

    it('takes the nearest step at the next integer on a fractional ratio, like the renderer', () => {
        expect(photoBackingPlan(320, 1.25)).toEqual({ device: 400, integer: 640 });
        expect(photoBackingPlan(320, 1.5)).toEqual({ device: 480, integer: 640 });
        expect(photoBackingPlan(320, 1.75)).toEqual({ device: 560, integer: 640 });
    });

    it('falls back to 1x on a missing ratio', () => {
        expect(photoBackingPlan(320, 0)).toEqual({ device: 320, integer: 320 });
        expect(photoBackingPlan(320, Number.NaN)).toEqual({ device: 320, integer: 320 });
    });
});
