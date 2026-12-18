import { FINGERPRINT_FONTS } from './fingerprintFonts';

const MESSAGE_KEY = 'Nitro_LegacyExternalInterface';
const READY_METHOD = 'standbyReady';
const LOADED_METHOD = 'standbyLoaded';
const SETTLED_METHOD = 'standbySettled';
const ENTER_METHOD = 'enterHotel';
const HOME_METHOD = 'clientHome';
const LINKS_METHOD = 'linksReady';
const OPEN_METHOD = 'openLink';
const FONTS_PER_TURN = 8;

/**
 * Standby is how a page that frames the client opens it ahead of the visit: `?standby=1` and no ticket. The client
 * loads everything that needs no session, stays off the socket and takes the SSO ticket from a message of that page.
 * Outside a frame nobody could send the ticket, and a ticket in the address is the ordinary entrance.
 */
export const isStandbyRequested = (search: string, framed: boolean, hasTicket: boolean): boolean =>
    framed && !hasTicket && new URLSearchParams(search).get('standby') === '1';

/**
 * The origins the ticket may come from, which are also the only ones told that the client is waiting: the client's
 * own origin and the embedding page the hotel names in `legacy.parent.origin`. The origin the browser reports for
 * the top window is not among them: it says who frames the client, not who may log a user into it.
 */
export const standbyOrigins = (ownOrigin: string, parentOrigin: unknown): string[] => {
    const origins = new Set<string>();

    for (const value of [ownOrigin, parentOrigin]) {
        if (typeof value !== 'string' || !value.length) continue;

        try {
            const origin = new URL(value).origin;

            if (origin !== 'null') origins.add(origin);
        } catch {}
    }

    return [...origins];
};

const notice = (method: string): string => MESSAGE_KEY + JSON.stringify({ method, params: [] });

/** The client listens: the ticket can be sent. */
export const standbyReadyMessage = (): string => notice(READY_METHOD);

/** Everything that needs no ticket is loaded: a ticket sent from now on gets in within about a second. */
export const standbyLoadedMessage = (): string => notice(LOADED_METHOD);

/** The ticket has been played: the client shows the hotel, or the screen that says why it does not. */
export const standbySettledMessage = (): string => notice(SETTLED_METHOD);

/** The visitor pressed the button back to the site: the page shows where they were before and keeps the client, and its session, out of sight. */
export const homeRequestMessage = (): string => notice(HOME_METHOD);

/** The hotel is on screen and the client listens: the page may send the links it wants opened. */
export const linksReadyMessage = (): string => notice(LINKS_METHOD);

/**
 * The handshake waits for a machine fingerprint that opens a peer connection, and the first one after the browser
 * starts blocks the page for seconds while Chrome lists its hardware video encoders. This asks for the same list
 * without blocking, so a client in standby has it over with before the ticket comes. A browser that cannot answer
 * loses nothing: the handshake pays as it always did.
 */
export const warmHandshake = async (capabilities: Pick<MediaCapabilities, 'encodingInfo'> | undefined): Promise<void> => {
    try {
        await capabilities?.encodingInfo({ type: 'webrtc', video: { contentType: 'video/H264', width: 640, height: 480, bitrate: 500_000, framerate: 30 } });
    } catch {}
};

/**
 * The client opens an audio context as it shows the hotel, and the first one of a browser session blocks the page for
 * half a second while the browser starts its audio service. Asking a media element for the default output starts the
 * same service without blocking anything. A browser without `setSinkId`, or a frame not allowed to pick a speaker,
 * loses nothing: the context pays as it always did.
 */
export const warmAudio = async (element: Partial<Pick<HTMLMediaElement, 'setSinkId'>> | undefined): Promise<void> => {
    try {
        await element?.setSinkId?.('default');
    } catch {}
};

/**
 * The same fingerprint measures a text in some ninety font families. The first time a browser is asked for a family
 * the system does not have it searches for it, a third of a second in all on the page's thread, between the opening
 * of the socket and the handshake; asked again, it answers from memory. This asks first, a few families at a time
 * while the page has nothing else to do, in a blank frame like the fingerprint's own: there the fonts of the client's
 * page do not answer in place of the system, and none of them is downloaded. Settles once every family has been
 * asked for, or none can be.
 */
export const warmFonts = (page: Pick<Document, 'createElement' | 'body'>, whenIdle: (work: () => void) => void): Promise<void> =>
    new Promise((resolve) => {
        try {
            const frame = page.createElement('iframe');
            const done = () => {
                frame.remove();
                resolve();
            };

            frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
            frame.src = 'about:blank';
            page.body.appendChild(frame);

            const context = frame.contentDocument?.createElement('canvas').getContext('2d');

            if (!context) {
                done();
                return;
            }

            let next = 0;
            const turn = () => {
                try {
                    for (const end = Math.min(next + FONTS_PER_TURN, FINGERPRINT_FONTS.length); next < end; next++) {
                        context.font = `72px ${FINGERPRINT_FONTS[next]}`;
                        context.measureText('WwMmLli0Oo');
                    }
                } catch {
                    next = FINGERPRINT_FONTS.length;
                }

                if (next < FINGERPRINT_FONTS.length) whenIdle(turn);
                else done();
            };

            whenIdle(turn);
        } catch {
            resolve();
        }
    });

export interface StandbyEntry {
    ticket: string;
}

interface HostMessage {
    source: unknown;
    origin: string;
    data: unknown;
}

/** What the embedding page asks for, with the text it carries: null for a message from anyone else, or of any other shape. */
const readHostCall = (event: HostMessage, parent: unknown, origins: readonly string[]): { method: unknown; text: string } | null => {
    if (event.source !== parent || !origins.includes(event.origin)) return null;
    if (typeof event.data !== 'string' || !event.data.startsWith(MESSAGE_KEY)) return null;

    try {
        const { method, params } = JSON.parse(event.data.substring(MESSAGE_KEY.length));
        const text = Array.isArray(params) ? params[0] : null;

        return typeof text === 'string' && text.length ? { method, text } : null;
    } catch {
        return null;
    }
};

/** The SSO ticket carried by an `enterHotel` message from the embedding page, or null for any other message. */
export const readStandbyEntry = (event: HostMessage, parent: unknown, origins: readonly string[]): StandbyEntry | null => {
    const call = readHostCall(event, parent, origins);

    if (!call || call.method !== ENTER_METHOD) return null;

    return { ticket: call.text };
};

/** The link carried by an `openLink` message from the embedding page, or null for any other message. */
export const readHostLink = (event: HostMessage, parent: unknown, origins: readonly string[]): string | null => {
    const call = readHostCall(event, parent, origins);

    return call?.method === OPEN_METHOD ? call.text : null;
};
