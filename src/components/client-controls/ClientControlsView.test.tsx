import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fullscreenDocument, homeUrl, onlineCountUrl, parseOnlineCount, toggleFullscreen } from './clientControls';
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
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse') && coarsePointer, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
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
