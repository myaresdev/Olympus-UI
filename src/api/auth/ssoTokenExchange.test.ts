import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const config = { endpoint: '' as string | null };

vi.mock('@olympus/renderer', () => ({
    GetConfiguration: () => ({
        getValue: (_key: string, fallback: string) => (config.endpoint === null ? fallback : config.endpoint),
        interpolate: (value: string) => value.replace('${api.url}', 'http://api.test')
    })
}));

vi.mock('./accessToken', () => ({
    isAccessTokenFor: () => false,
    clearAccessToken: vi.fn(),
    getAccessTokenExpiresAt: () => null,
    persistAccessTokenFromPayload: vi.fn()
}));

describe('exchangeSsoTicketForAccessToken', () => {
    let fetchSpy: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }));
        vi.stubGlobal('fetch', fetchSpy);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.resetModules();
    });

    it('skips the exchange when login.sso-token.endpoint is empty (emulators without a token API)', async () => {
        config.endpoint = '';
        const { exchangeSsoTicketForAccessToken } = await import('./ssoTokenExchange');

        await exchangeSsoTicketForAccessToken('ticket');

        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('posts the ticket to the interpolated endpoint when configured', async () => {
        config.endpoint = null;
        const { exchangeSsoTicketForAccessToken } = await import('./ssoTokenExchange');

        await exchangeSsoTicketForAccessToken('ticket');

        expect(fetchSpy).toHaveBeenCalledTimes(1);
        expect(fetchSpy.mock.calls[0][0]).toBe('http://api.test/api/auth/sso-token');
    });
});
