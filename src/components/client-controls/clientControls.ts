import { CreateLinkEvent, GetConfigurationValue, homeRequestMessage, linksReadyMessage, readHostLink, standbyOrigins } from '../../api';

export const ONLINE_COUNT_INTERVAL_MS = 15000;

/* The CMS endpoint behind the old client-page counter; the key lets a hotel point elsewhere. */
export const onlineCountUrl = (): string => {
    const configured = GetConfigurationValue<string>('cms.online_count.url', '');

    if (configured) return configured;

    const prefix = GetConfigurationValue<string>('url.prefix', '').replace(/\/$/, '');

    return `${prefix}/api/online-count`;
};

/* The hotel's site, the page that embeds the client; the key lets a hotel send the button elsewhere.
   A client served on its own is that page already: there is nowhere to go back to. */
export const homeUrl = (win: Window = window): string => {
    const configured = GetConfigurationValue<string>('cms.home.url', '') || GetConfigurationValue<string>('url.prefix', '');

    if (!configured) return '';

    try {
        const home = new URL(configured, win.location.href);
        const samePage = home.origin === win.location.origin && home.pathname.replace(/\/$/, '') === win.location.pathname.replace(/\/$/, '');

        return win.top === win && samePage ? '' : home.href;
    } catch {
        return '';
    }
};

/* A page that keeps the client alive while the visitor is elsewhere on the site says so with `home=host` in the
   client's address. There the button asks that page to bring the visitor back where they were on the site and the
   session stays; the link to the homepage, which any other page gets, unloads the client. */
export const hostTakesHome = (win: Window = window): boolean => win.parent !== win && new URLSearchParams(win.location.search).get('home') === 'host';

const hostOrigins = (win: Window): string[] => standbyOrigins(win.location.origin, GetConfigurationValue<unknown>('legacy.parent.origin', ''));

const tellHost = (message: string, win: Window): void => {
    for (const origin of hostOrigins(win)) win.parent.postMessage(message, origin);
};

export const askHostForHome = (win: Window = window): void => tellHost(homeRequestMessage(), win);

/* The page that frames the client can have it open a window on the way in: it names a link of the client, the kind
   the client's own buttons fire. This tells that page links are taken from now on and hands each one it sends to
   `open`. Returns the teardown. */
export const takeHostLinks = (open: (link: string) => void, win: Window = window): (() => void) => {
    if (win.parent === win) return () => undefined;

    const origins = hostOrigins(win);
    const onMessage = (event: MessageEvent) => {
        const link = readHostLink(event, win.parent, origins);

        if (link) open(link);
    };

    win.addEventListener('message', onMessage);
    tellHost(linksReadyMessage(), win);

    return () => win.removeEventListener('message', onMessage);
};

/* A client opened ahead of the visit gets the link with the click that brings the visitor in, before the hotel
   exists. `listen` starts taking links, once; one that comes before `hotelUp` waits and is opened then, in the order
   it came, so the hotel comes on screen with the window in it and not the window a while after the hotel. */
export const createHostLinks = (open: (link: string) => void, win: Window = window) => {
    const waiting: string[] = [];
    let listening = false;
    let up = false;

    return {
        listen: (): void => {
            if (listening) return;

            listening = true;
            takeHostLinks((link) => {
                if (up) open(link);
                else waiting.push(link);
            }, win);
        },
        hotelUp: (): void => {
            up = true;

            for (const link of waiting.splice(0)) open(link);
        },
        hotelDown: (): void => {
            up = false;
        }
    };
};

export const hostLinks = createHostLinks(CreateLinkEvent);

export const parseOnlineCount = (payload: unknown): number | null => {
    const count = (payload as { data?: { onlineCount?: unknown } })?.data?.onlineCount;

    return typeof count === 'number' && Number.isFinite(count) ? count : null;
};

/* The client runs in an iframe on the CMS page: going fullscreen on the top document
   takes the whole page with it. Reading `top.document` throws cross-origin, then the
   client's own document is the best we can do. */
export const fullscreenDocument = (win: Window = window): Document => {
    try {
        return (win.top ?? win).document;
    } catch {
        return win.document;
    }
};

export const isFullscreen = (win: Window = window): boolean => !!fullscreenDocument(win).fullscreenElement;

export const canFullscreen = (win: Window = window): boolean => typeof fullscreenDocument(win).documentElement.requestFullscreen === 'function';

/* Resolves to whether the request went through: the browser denies it without a
   live user gesture, and iPhone Safari has no such API for a page at all. */
export const requestFullscreen = async (win: Window = window): Promise<boolean> => {
    const doc = fullscreenDocument(win);

    try {
        await doc.documentElement.requestFullscreen();

        return true;
    } catch {
        return false;
    }
};

export const toggleFullscreen = async (win: Window = window): Promise<void> => {
    const doc = fullscreenDocument(win);

    if (!doc.fullscreenElement) {
        await requestFullscreen(win);
        return;
    }

    try {
        await doc.exitFullscreen();
    } catch {
        /* already left */
    }
};

export const AUTO_FULLSCREEN_EVENTS = ['touchend', 'click'] as const;
export const AUTO_FULLSCREEN_MAX_TRIES = 6;

/* On a phone the client sits under the browser bars until a gesture lets us ask
   for the screen. The first touch on the room canvas reaches us without a user
   activation yet (seen on Android Chrome: the tap that enters the room fails the
   permission check, the next passes), so keep listening until a request goes
   through, the user has been fullscreen once (leaving it again is their choice)
   or a few tries went nowhere. Returns the teardown. */
export const armAutoFullscreen = (win: Window = window, target: Document = win.document): (() => void) => {
    if (!canFullscreen(win) || isFullscreen(win)) return () => undefined;

    let tries = 0;
    let pending = false;
    const stop = () => AUTO_FULLSCREEN_EVENTS.forEach((type) => target.removeEventListener(type, onGesture, true));
    const onGesture = () => {
        if (pending) return;

        if (isFullscreen(win) || win.navigator.userActivation?.isActive === false) {
            if (isFullscreen(win)) stop();
            return;
        }

        pending = true;
        tries++;

        requestFullscreen(win).then((granted) => {
            pending = false;

            if (granted || tries >= AUTO_FULLSCREEN_MAX_TRIES) stop();
        });
    };

    AUTO_FULLSCREEN_EVENTS.forEach((type) => target.addEventListener(type, onGesture, true));

    return stop;
};

export const reloadClient = (win: Window = window): void => {
    try {
        (win.top ?? win).location.reload();
    } catch {
        win.location.reload();
    }
};
