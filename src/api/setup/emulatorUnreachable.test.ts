import { describe, expect, it } from 'vitest';
import { describeError, detectConfigUnreachable, shouldShowEmulatorDetails } from './emulatorUnreachable';

describe('detectConfigUnreachable', () => {
    const url = 'http://127.0.0.1:8088/configuration/renderer-config.json';

    it('is silent when the config does not come from the emulator', () => {
        expect(detectConfigUnreachable('', false, new Error('HTTP 404'))).toBeNull();
    });

    it('is silent when the plugin answered', () => {
        expect(detectConfigUnreachable(url, true, null)).toBeNull();
    });

    it('reports the emulator config URL and the fetch error when nothing answered', () => {
        expect(detectConfigUnreachable(url, false, new TypeError('Failed to fetch'))).toEqual({ kind: 'config', url, error: 'Failed to fetch' });
    });

    it('reports even without an error object, when init swallowed the failure', () => {
        expect(detectConfigUnreachable(url, false, null)).toEqual({ kind: 'config', url, error: '' });
    });
});

describe('describeError', () => {
    it('reads Error messages and stringifies the rest', () => {
        expect(describeError(new Error('boom'))).toBe('boom');
        expect(describeError('plain')).toBe('plain');
        expect(describeError(undefined)).toBe('');
    });
});

describe('shouldShowEmulatorDetails', () => {
    it('shows the technical block on the emulator machine', () => {
        expect(shouldShowEmulatorDetails('127.0.0.1', '', null)).toBe(true);
        expect(shouldShowEmulatorDetails('localhost', '', null)).toBe(true);
        expect(shouldShowEmulatorDetails('LOCALHOST', '', null)).toBe(true);
    });

    it('hides it from players on a public host', () => {
        expect(shouldShowEmulatorDetails('olympus.example', '?sso=abc', null)).toBe(false);
        expect(shouldShowEmulatorDetails('192.168.1.20', '', '0')).toBe(false);
    });

    it('lets an admin opt in with the secure debug switch', () => {
        expect(shouldShowEmulatorDetails('olympus.example', '?secureDebug=1', null)).toBe(true);
        expect(shouldShowEmulatorDetails('olympus.example', '', '1')).toBe(true);
    });
});
