import { describe, expect, it, vi } from 'vitest';

vi.mock('@olympus/renderer', () => ({
    GetConfiguration: () => ({
        getValue: (_key: string, fallback: unknown) => fallback
    })
}));

import { BuildDiscordAuthorizeUrl, DISCORD_CALLBACK_MESSAGE, DiscordAvatarUrl, ParseDiscordCallbackMessage } from './DiscordOAuth';

describe('discord oauth helpers', () => {
    it('builds the authorize url with identify scope and the issued state', () => {
        const url = new URL(BuildDiscordAuthorizeUrl('123', 'http://127.0.0.1:8080/cb.html', 'abc'));

        expect(url.origin + url.pathname).toBe('https://discord.com/oauth2/authorize');
        expect(url.searchParams.get('client_id')).toBe('123');
        expect(url.searchParams.get('response_type')).toBe('code');
        expect(url.searchParams.get('scope')).toBe('identify');
        expect(url.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:8080/cb.html');
        expect(url.searchParams.get('state')).toBe('abc');
    });

    it('accepts a callback message only from the same origin with the expected state', () => {
        const origin = 'http://127.0.0.1:8080';
        const good = { type: DISCORD_CALLBACK_MESSAGE, code: ' c0de ', state: 's1' };

        expect(ParseDiscordCallbackMessage(good, origin, origin, 's1')).toEqual({ code: 'c0de', error: '' });
        expect(ParseDiscordCallbackMessage(good, 'https://evil.example', origin, 's1')).toBeNull();
        expect(ParseDiscordCallbackMessage(good, origin, origin, 'other')).toBeNull();
        expect(ParseDiscordCallbackMessage({ ...good, type: 'x' }, origin, origin, 's1')).toBeNull();
        expect(ParseDiscordCallbackMessage(null, origin, origin, 's1')).toBeNull();
        expect(ParseDiscordCallbackMessage(good, origin, origin, '')).toBeNull();
    });

    it('reports the discord error when the user denies access', () => {
        const origin = 'http://127.0.0.1:8080';
        const denied = { type: DISCORD_CALLBACK_MESSAGE, error: 'access_denied', state: 's1' };

        expect(ParseDiscordCallbackMessage(denied, origin, origin, 's1')).toEqual({ code: '', error: 'access_denied' });
        expect(ParseDiscordCallbackMessage({ type: DISCORD_CALLBACK_MESSAGE, state: 's1' }, origin, origin, 's1')).toBeNull();
    });

    it('resolves avatar urls including the default embed avatar', () => {
        expect(DiscordAvatarUrl('80351110224678912', 'abc123')).toBe('https://cdn.discordapp.com/avatars/80351110224678912/abc123.png?size=64');
        expect(DiscordAvatarUrl('80351110224678912', 'a_abc123')).toBe('https://cdn.discordapp.com/avatars/80351110224678912/a_abc123.gif?size=64');
        expect(DiscordAvatarUrl('80351110224678912', '')).toMatch(/^https:\/\/cdn\.discordapp\.com\/embed\/avatars\/[0-5]\.png$/);
        expect(DiscordAvatarUrl('', 'abc')).toBe('');
    });
});
