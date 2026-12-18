import { describe, expect, it, vi } from 'vitest';
import { FINGERPRINT_FONTS } from './fingerprintFonts';
import {
    isStandbyRequested,
    linksReadyMessage,
    readHostLink,
    readStandbyEntry,
    standbyLoadedMessage,
    homeRequestMessage,
    standbyOrigins,
    standbyReadyMessage,
    standbySettledMessage,
    warmAudio,
    warmFonts,
    warmHandshake
} from './standby';

const PREFIX = 'Nitro_LegacyExternalInterface';
const parent = {};
const origins = ['https://hotel.example'];
const message = (payload: unknown, from: Partial<{ source: unknown; origin: string }> = {}) => ({
    source: parent as unknown,
    origin: 'https://hotel.example',
    data: PREFIX + JSON.stringify(payload),
    ...from
});

describe('isStandbyRequested', () => {
    it('is asked with standby=1 by the page framing the client', () => {
        expect(isStandbyRequested('?standby=1', true, false)).toBe(true);
        expect(isStandbyRequested('?room=7&standby=1', true, false)).toBe(true);
    });

    it('leaves every existing entrance as it is', () => {
        expect(isStandbyRequested('', true, false)).toBe(false);
        expect(isStandbyRequested('?standby=0', true, false)).toBe(false);
        expect(isStandbyRequested('?standby', true, false)).toBe(false);
    });

    it('yields to a ticket in the address', () => {
        expect(isStandbyRequested('?standby=1', true, true)).toBe(false);
    });

    it('needs a page that can send the ticket', () => {
        expect(isStandbyRequested('?standby=1', false, false)).toBe(false);
    });
});

describe('standbyOrigins', () => {
    it('is the own origin when the hotel names no embedding page', () => {
        expect(standbyOrigins('https://hotel.example', '')).toEqual(['https://hotel.example']);
        expect(standbyOrigins('https://hotel.example', undefined)).toEqual(['https://hotel.example']);
    });

    it('adds the embedding page the hotel names, reduced to its origin', () => {
        expect(standbyOrigins('https://client.example', 'https://hotel.example/home')).toEqual(['https://client.example', 'https://hotel.example']);
        expect(standbyOrigins('https://hotel.example', 'https://hotel.example/')).toEqual(['https://hotel.example']);
    });

    it('drops what is not an origin', () => {
        expect(standbyOrigins('null', 'not a url')).toEqual([]);
        expect(standbyOrigins('https://hotel.example', 'data:text/html,x')).toEqual(['https://hotel.example']);
        expect(standbyOrigins('https://hotel.example', 7)).toEqual(['https://hotel.example']);
    });
});

describe('standbyReadyMessage', () => {
    it('uses the channel the client already talks to its page on', () => {
        expect(standbyReadyMessage()).toBe(PREFIX + '{"method":"standbyReady","params":[]}');
    });
});

describe('standbyLoadedMessage and standbySettledMessage', () => {
    it('tell the page when it can keep its own screen up and when to show the client', () => {
        expect(standbyLoadedMessage()).toBe(PREFIX + '{"method":"standbyLoaded","params":[]}');
        expect(standbySettledMessage()).toBe(PREFIX + '{"method":"standbySettled","params":[]}');
    });
});

describe('homeRequestMessage', () => {
    it('asks the page for its home', () => {
        expect(homeRequestMessage()).toBe(PREFIX + '{"method":"clientHome","params":[]}');
    });
});

describe('linksReadyMessage', () => {
    it('is a notice with no parameters', () => {
        expect(linksReadyMessage()).toBe(PREFIX + '{"method":"linksReady","params":[]}');
    });
});

describe('warmHandshake', () => {
    it('asks for the encoders a peer connection would wait for', async () => {
        const encodingInfo = vi.fn().mockResolvedValue({ supported: true });

        await warmHandshake({ encodingInfo });

        expect(encodingInfo).toHaveBeenCalledTimes(1);
        expect(encodingInfo).toHaveBeenCalledWith(expect.objectContaining({ type: 'webrtc' }));
    });

    it('is harmless in a browser that cannot answer', async () => {
        await expect(warmHandshake(undefined)).resolves.toBeUndefined();
        await expect(warmHandshake({ encodingInfo: vi.fn().mockRejectedValue(new TypeError('unsupported')) })).resolves.toBeUndefined();
    });
});

describe('warmAudio', () => {
    it('asks a media element for the default output', async () => {
        const setSinkId = vi.fn().mockResolvedValue(undefined);

        await warmAudio({ setSinkId });

        expect(setSinkId).toHaveBeenCalledExactlyOnceWith('default');
    });

    it('costs nothing where the output cannot be asked for', async () => {
        await expect(warmAudio(undefined)).resolves.toBeUndefined();
        await expect(warmAudio({})).resolves.toBeUndefined();
        await expect(warmAudio({ setSinkId: vi.fn().mockRejectedValue(new DOMException('speaker-selection', 'NotAllowedError')) })).resolves.toBeUndefined();
        await expect(
            warmAudio({
                setSinkId: () => {
                    throw new TypeError('unsupported');
                }
            })
        ).resolves.toBeUndefined();
    });
});

describe('warmFonts', () => {
    const fakePage = (context: unknown) => {
        const frame = { style: { cssText: '' }, src: '', contentDocument: { createElement: () => ({ getContext: () => context }) }, remove: vi.fn() };
        const page = { createElement: () => frame, body: { appendChild: vi.fn() } };

        return { frame, page: page as unknown as Document };
    };

    it('measures every family of the fingerprint once, a few at a time, and settles after the last', async () => {
        const asked: string[] = [];
        const context = {
            set font(value: string) {
                asked.push(value);
            },
            measureText: vi.fn()
        };
        const { frame, page } = fakePage(context);
        const turns: (() => void)[] = [];
        const settled = vi.fn();

        void warmFonts(page, (work) => turns.push(work)).then(settled);

        expect(asked).toEqual([]);

        turns.shift()?.();

        expect(asked.length).toBeGreaterThan(0);
        expect(asked.length).toBeLessThan(FINGERPRINT_FONTS.length);
        expect(frame.remove).not.toHaveBeenCalled();
        await Promise.resolve();
        expect(settled).not.toHaveBeenCalled();

        while (turns.length) turns.shift()?.();

        await Promise.resolve();
        expect(settled).toHaveBeenCalledTimes(1);
        expect(asked).toEqual(FINGERPRINT_FONTS.map((family) => `72px ${family}`));
        expect(context.measureText).toHaveBeenCalledTimes(FINGERPRINT_FONTS.length);
        expect(frame.remove).toHaveBeenCalledTimes(1);
    });

    it('settles at once at a browser that cannot measure', async () => {
        const blind = fakePage(null);
        const broken = fakePage({
            measureText: () => {
                throw new Error('no canvas');
            }
        });
        const turns: (() => void)[] = [];

        await expect(warmFonts(blind.page, (work) => turns.push(work))).resolves.toBeUndefined();

        expect(turns).toEqual([]);
        expect(blind.frame.remove).toHaveBeenCalledTimes(1);

        const stopped = warmFonts(broken.page, (work) => turns.push(work));
        turns.shift()?.();

        await expect(stopped).resolves.toBeUndefined();
        expect(turns).toEqual([]);
        expect(broken.frame.remove).toHaveBeenCalledTimes(1);
        await expect(warmFonts({} as Document, vi.fn())).resolves.toBeUndefined();
    });
});

describe('readStandbyEntry', () => {
    it('takes the ticket from the embedding page', () => {
        expect(readStandbyEntry(message({ method: 'enterHotel', params: ['abc-_1'] }), parent, origins)).toEqual({ ticket: 'abc-_1' });
    });

    it('ignores a message that does not come from the parent window', () => {
        expect(readStandbyEntry(message({ method: 'enterHotel', params: ['abc'] }, { source: {} }), parent, origins)).toBeNull();
        expect(readStandbyEntry(message({ method: 'enterHotel', params: ['abc'] }, { source: null }), parent, origins)).toBeNull();
    });

    it('ignores a parent on an origin the hotel did not name', () => {
        expect(readStandbyEntry(message({ method: 'enterHotel', params: ['abc'] }, { origin: 'https://evil.example' }), parent, origins)).toBeNull();
        expect(readStandbyEntry(message({ method: 'enterHotel', params: ['abc'] }), parent, [])).toBeNull();
    });

    it('ignores every other message', () => {
        expect(readStandbyEntry(message({ method: 'cycleZoom', params: ['abc'] }), parent, origins)).toBeNull();
        expect(readStandbyEntry(message({ method: 'enterHotel', params: [] }), parent, origins)).toBeNull();
        expect(readStandbyEntry(message({ method: 'enterHotel', params: [''] }), parent, origins)).toBeNull();
        expect(readStandbyEntry(message({ method: 'enterHotel', params: [7] }), parent, origins)).toBeNull();
        expect(readStandbyEntry(message({ method: 'enterHotel', params: 'abc' }), parent, origins)).toBeNull();
        expect(readStandbyEntry(message(null), parent, origins)).toBeNull();
        expect(readStandbyEntry({ ...message({}), data: PREFIX + '{' }, parent, origins)).toBeNull();
        expect(readStandbyEntry({ ...message({}), data: 'enterHotel' }, parent, origins)).toBeNull();
        expect(readStandbyEntry({ ...message({}), data: { method: 'enterHotel', params: ['abc'] } }, parent, origins)).toBeNull();
    });
});

describe('readHostLink', () => {
    it('takes the link from the embedding page', () => {
        expect(readHostLink(message({ method: 'openLink', params: ['friends-dock/show'] }), parent, origins)).toBe('friends-dock/show');
    });

    it('ignores a link from anyone else', () => {
        expect(readHostLink(message({ method: 'openLink', params: ['friends-dock/show'] }, { source: {} }), parent, origins)).toBeNull();
        expect(readHostLink(message({ method: 'openLink', params: ['friends-dock/show'] }, { origin: 'https://evil.example' }), parent, origins)).toBeNull();
    });

    it('ignores every other message', () => {
        expect(readHostLink(message({ method: 'enterHotel', params: ['abc'] }), parent, origins)).toBeNull();
        expect(readHostLink(message({ method: 'openLink', params: [] }), parent, origins)).toBeNull();
        expect(readHostLink(message({ method: 'openLink', params: [''] }), parent, origins)).toBeNull();
        expect(readHostLink(message({ method: 'openLink', params: [7] }), parent, origins)).toBeNull();
        expect(readHostLink({ ...message({}), data: PREFIX + '{' }, parent, origins)).toBeNull();
    });
});
