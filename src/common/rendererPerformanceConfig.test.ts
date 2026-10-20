import { describe, expect, it } from 'vitest';
import { parseConfigBoolean, parseResolutionMode, parseScaleMode } from './rendererPerformanceConfig';

describe('parseResolutionMode', () => {
    it('accepts the named modes case-insensitively', () => {
        expect(parseResolutionMode('ceil')).toBe('ceil');
        expect(parseResolutionMode('Device')).toBe('device');
        expect(parseResolutionMode(' floor ')).toBe('floor');
    });

    it('accepts a fixed ratio between 0.5 and 4, as number or string', () => {
        expect(parseResolutionMode(1)).toBe(1);
        expect(parseResolutionMode('1.5')).toBe(1.5);
        expect(parseResolutionMode(4)).toBe(4);
    });

    it('falls back to ceil on garbage or out-of-range values', () => {
        expect(parseResolutionMode(undefined)).toBe('ceil');
        expect(parseResolutionMode('')).toBe('ceil');
        expect(parseResolutionMode('retina')).toBe('ceil');
        expect(parseResolutionMode(0)).toBe('ceil');
        expect(parseResolutionMode(8)).toBe('ceil');
        expect(parseResolutionMode(NaN)).toBe('ceil');
    });
});

describe('parseScaleMode', () => {
    it('accepts the three named modes, case-insensitively', () => {
        expect(parseScaleMode('nearest')).toBe('nearest');
        expect(parseScaleMode(' Linear ')).toBe('linear');
        expect(parseScaleMode('AUTO')).toBe('auto');
    });

    it('falls back to nearest on anything else', () => {
        expect(parseScaleMode('bilinear')).toBe('nearest');
        expect(parseScaleMode(1)).toBe('nearest');
        expect(parseScaleMode(undefined)).toBe('nearest');
    });
});

describe('parseConfigBoolean', () => {
    it('reads booleans and their string forms', () => {
        expect(parseConfigBoolean(true, false)).toBe(true);
        expect(parseConfigBoolean('false', true)).toBe(false);
        expect(parseConfigBoolean('1', false)).toBe(true);
        expect(parseConfigBoolean('0', true)).toBe(false);
    });

    it('keeps the fallback for anything else', () => {
        expect(parseConfigBoolean(undefined, true)).toBe(true);
        expect(parseConfigBoolean('yes', false)).toBe(false);
        expect(parseConfigBoolean(null, true)).toBe(true);
    });
});
