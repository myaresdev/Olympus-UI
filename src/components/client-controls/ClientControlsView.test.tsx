import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    askHostForHome,
    createHostLinks,
    fullscreenDocument,
    homeUrl,
    hostTakesHome,
    onlineCountUrl,
    parseOnlineCount,
    takeHostLinks,
    toggleFullscreen
} from './clientControls';
import { ClientControlsView } from './ClientControlsView';

const config = new Map<string, unknown>([['url.prefix', 'http://cms.test/']]);

vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();

    return {
        ...actual,
        GetConfigurationValue: (key: string, fallback: unknown) => (config.has(key) ? config.get(key) : fallback),
        localizeWithFallback: (_key: string, fallback: string) => fallback
    };
});

vi.mock('../../hooks', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../hooks')>();

    return { ...actual, useSessionInfo: () => ({ userInfo: { userId: 1 } }) };
});

const fetchMock = vi.fn();
const requestFullscreen = vi.fn(() => Promise.resolve());
const exitFullscreen = vi.fn(() => Promise.resolve());
let coarsePointer = false;

describe('client controls helpers', () => {
    it('reads the counter from the CMS payload only when it is a number', () => {
        expect(parseOnlineCount({ data: { onlineCount: 42 } })).toBe(42);
        expect(parseOnlineCount({ data: { onlineCount: '42' } })).toBeNull();
        expect(parseOnlineCount(null)).toBeNull();
    });

    it('builds the counter url from the CMS prefix unless one is configured', () => {
        expect(onlineCountUrl()).toBe('http://cms.test/api/online-count');

        config.set('cms.online_count.url', 'https://api.test/online');
        expect(onlineCountUrl()).toBe('https://api.test/online');
        config.delete('cms.online_count.url');
    });

    it('sends home to the site, to the configured page, or nowhere when the client is that page', () => {
        const page = (href: string, framed: boolean) => {
            const win = { location: new URL(href) } as unknown as { top: unknown };

            win.top = framed ? {} : win;

            return win as unknown as Window;
        };

        expect(homeUrl(page('http://client.test/', false))).toBe('http://cms.test/');
        expect(homeUrl(page('http://cms.test/game/nitro', false))).toBe('http://cms.test/');
        expect(homeUrl(page('http://cms.test/?sso=abc', false))).toBe('');
        expect(homeUrl(page('http://cms.test/', true))).toBe('http://cms.test/');

        config.set('cms.home.url', 'https://hotel.test/user/me');
        expect(homeUrl(page('http://cms.test/', false))).toBe('https://hotel.test/user/me');
        config.delete('cms.home.url');

        config.delete('url.prefix');
        expect(homeUrl(page('http://client.test/', false))).toBe('');
        config.set('url.prefix', 'http://cms.test/');
    });

    it('asks the framing page for its home only where that page says it keeps the client', () => {
        const postMessage = vi.fn();
        const page = (href: string, framed: boolean) => {
            const win = { location: new URL(href) } as unknown as { parent: unknown };

            win.parent = framed ? { postMessage } : win;

            return win as unknown as Window;
        };

        expect(hostTakesHome(page('http://cms.test/client/?standby=1&home=host', true))).toBe(true);
        expect(hostTakesHome(page('http://cms.test/client/?sso=abc', true))).toBe(false);
        expect(hostTakesHome(page('http://cms.test/client/?home=host', false))).toBe(false);

        config.set('legacy.parent.origin', 'https://hotel.test');
        askHostForHome(page('http://cms.test/client/?home=host', true));
        config.delete('legacy.parent.origin');

        const message = 'Nitro_LegacyExternalInterface{"method":"clientHome","params":[]}';

        expect(postMessage.mock.calls).toEqual([
            [message, 'http://cms.test'],
            [message, 'https://hotel.test']
        ]);
    });

    it('tells the framing page it takes links, and opens the ones that page sends', () => {
        const postMessage = vi.fn();
        const parent = { postMessage };
        const listeners = new Map<string, (event: unknown) => void>();
        const framed = {
            location: new URL('http://cms.test/client/?home=host'),
            parent,
            addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
            removeEventListener: (type: string) => listeners.delete(type)
        } as unknown as Window;
        const open = vi.fn();
        const sent = (link: string) => 'Nitro_LegacyExternalInterface' + JSON.stringify({ method: 'openLink', params: [link] });

        const stop = takeHostLinks(open, framed);

        expect(postMessage.mock.calls).toEqual([['Nitro_LegacyExternalInterface{"method":"linksReady","params":[]}', 'http://cms.test']]);

        listeners.get('message')?.({ source: parent, origin: 'http://cms.test', data: sent('friends-dock/show') });
        listeners.get('message')?.({ source: parent, origin: 'https://evil.example', data: sent('navigator/goto/7') });
        listeners.get('message')?.({ source: {}, origin: 'http://cms.test', data: sent('navigator/goto/7') });

        expect(open.mock.calls).toEqual([['friends-dock/show']]);

        stop();
        expect(listeners.size).toBe(0);

        const alone = { location: new URL('http://cms.test/client/'), addEventListener: vi.fn() } as unknown as { parent: unknown };

        alone.parent = alone;
        postMessage.mockClear();
        takeHostLinks(open, alone as unknown as Window)();

        expect(postMessage).not.toHaveBeenCalled();
        expect((alone as unknown as { addEventListener: unknown }).addEventListener).not.toHaveBeenCalled();
    });

    it('keeps the links that come before the hotel and opens them, in order, as it comes up', () => {
        const postMessage = vi.fn();
        const parent = { postMessage };
        const listeners = new Map<string, (event: unknown) => void>();
        const addEventListener = vi.fn((type: string, listener: (event: unknown) => void) => listeners.set(type, listener));
        const framed = { location: new URL('http://cms.test/client/?standby=1'), parent, addEventListener, removeEventListener: vi.fn() } as unknown as Window;
        const open = vi.fn();
        const send = (link: string) =>
            listeners.get('message')?.({
                source: parent,
                origin: 'http://cms.test',
                data: 'Nitro_LegacyExternalInterface' + JSON.stringify({ method: 'openLink', params: [link] })
            });
        const links = createHostLinks(open, framed);

        links.listen();
        links.listen();

        expect(postMessage).toHaveBeenCalledTimes(1);
        expect(addEventListener).toHaveBeenCalledTimes(1);

        send('navigator/goto/7');
        send('achievements/show');

        expect(open).not.toHaveBeenCalled();

        links.hotelUp();

        expect(open.mock.calls).toEqual([['navigator/goto/7'], ['achievements/show']]);

        send('catalog/show');

        expect(open.mock.calls).toEqual([['navigator/goto/7'], ['achievements/show'], ['catalog/show']]);

        links.hotelDown();
        send('inventory/show/badges');
        links.hotelUp();
        links.hotelUp();

        expect(open.mock.calls.slice(3)).toEqual([['inventory/show/badges']]);
    });

    it('goes fullscreen on the top document and falls back to its own when cross-origin', async () => {
        const topDoc = { fullscreenElement: null, documentElement: { requestFullscreen }, exitFullscreen };
        const own = { document: { fullscreenElement: null } };
        const sameOrigin = { ...own, top: { document: topDoc } } as unknown as Window;

        expect(fullscreenDocument(sameOrigin)).toBe(topDoc);
        await toggleFullscreen(sameOrigin);
        expect(requestFullscreen).toHaveBeenCalledTimes(1);

        const crossOrigin = {
            document: own.document,
            get top() {
                return {
                    get document(): Document {
                        throw new DOMException('Blocked a frame', 'SecurityError');
                    }
                };
            }
        } as unknown as Window;

        expect(fullscreenDocument(crossOrigin)).toBe(own.document);
    });
});

describe('ClientControlsView', () => {
    beforeEach(() => {
        fetchMock.mockReset();
        requestFullscreen.mockClear();
        fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: { onlineCount: 7 } }) });
        vi.stubGlobal('fetch', fetchMock);
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: query.includes('coarse') && coarsePointer,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn()
        }));
        Object.defineProperty(document.documentElement, 'requestFullscreen', { configurable: true, value: requestFullscreen });
        Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen });
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
        coarsePointer = false;
    });

    it('shows reload, fullscreen and the users online from the CMS', async () => {
        render(<ClientControlsView />);

        expect(screen.getByLabelText('Reload client')).toBeTruthy();
        expect(screen.getByLabelText('Fullscreen')).toBeTruthy();
        await waitFor(() => expect(screen.getByText('7')).toBeTruthy());
        expect(fetchMock.mock.calls[0][0]).toBe('http://cms.test/api/online-count');
    });

    it('links the whole page, not just the client frame, to the hotel homepage', () => {
        render(<ClientControlsView />);

        const home = screen.getByLabelText('Hotel homepage') as HTMLAnchorElement;

        expect(home.href).toBe('http://cms.test/');
        expect(home.target).toBe('_top');
    });

    it('leaves the home link to the browser on a page that does not keep the client', () => {
        const postMessage = vi.spyOn(window.parent, 'postMessage');
        let taken: boolean | undefined;
        // Stops the navigation jsdom cannot perform, after noting whether the button had already stopped it.
        const watch = (event: Event) => {
            taken = event.defaultPrevented;
            event.preventDefault();
        };

        document.addEventListener('click', watch);
        render(<ClientControlsView />);
        fireEvent.click(screen.getByLabelText('Hotel homepage'));
        document.removeEventListener('click', watch);

        expect(taken).toBe(false);
        expect(postMessage).not.toHaveBeenCalled();
        postMessage.mockRestore();
    });

    it('where the page keeps the client, is a back button that asks that page instead of leaving', () => {
        const postMessage = vi.fn();
        const address = window.location.href;

        window.history.replaceState(null, '', '/client/?standby=1&home=host');
        vi.stubGlobal('parent', { postMessage });
        render(<ClientControlsView />);

        expect(screen.queryByLabelText('Hotel homepage')).toBeNull();
        expect(fireEvent.click(screen.getByLabelText('Back to the site'))).toBe(false);
        expect(postMessage).toHaveBeenCalledWith('Nitro_LegacyExternalInterface{"method":"clientHome","params":[]}', window.location.origin);

        window.history.replaceState(null, '', address);
    });

    it('has no home button without a site to go back to', () => {
        config.delete('url.prefix');
        render(<ClientControlsView />);
        config.set('url.prefix', 'http://cms.test/');

        expect(screen.queryByLabelText('Hotel homepage')).toBeNull();
        expect(screen.getByLabelText('Reload client')).toBeTruthy();
    });

    it('asks for fullscreen when the button is pressed', async () => {
        render(<ClientControlsView />);

        fireEvent.click(screen.getByLabelText('Fullscreen'));

        await waitFor(() => expect(requestFullscreen).toHaveBeenCalledTimes(1));
    });

    it('on a phone goes fullscreen on the first touch and only then', async () => {
        coarsePointer = true;
        render(<ClientControlsView />);

        expect(requestFullscreen).not.toHaveBeenCalled();
        fireEvent.touchEnd(document.body);
        await waitFor(() => expect(requestFullscreen).toHaveBeenCalledTimes(1));

        fireEvent.touchEnd(document.body);
        fireEvent.click(document.body);
        await Promise.resolve();

        expect(requestFullscreen).toHaveBeenCalledTimes(1);
    });

    it('keeps asking while the browser refuses and skips taps without a user activation', async () => {
        coarsePointer = true;
        requestFullscreen.mockRejectedValueOnce(new TypeError('Permissions check failed'));
        const activation = { isActive: false };
        Object.defineProperty(navigator, 'userActivation', { configurable: true, value: activation });
        render(<ClientControlsView />);

        fireEvent.touchEnd(document.body);
        expect(requestFullscreen).not.toHaveBeenCalled();

        activation.isActive = true;
        fireEvent.touchEnd(document.body);
        await waitFor(() => expect(requestFullscreen).toHaveBeenCalledTimes(1));

        fireEvent.touchEnd(document.body);
        await waitFor(() => expect(requestFullscreen).toHaveBeenCalledTimes(2));

        fireEvent.touchEnd(document.body);
        await Promise.resolve();
        expect(requestFullscreen).toHaveBeenCalledTimes(2);

        Object.defineProperty(navigator, 'userActivation', { configurable: true, value: undefined });
    });

    it('with a mouse leaves fullscreen to the button', () => {
        render(<ClientControlsView />);

        fireEvent.touchEnd(document.body);

        expect(requestFullscreen).not.toHaveBeenCalled();
    });
});
