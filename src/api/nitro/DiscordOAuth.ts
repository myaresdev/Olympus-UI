import { GetConfigurationValue } from './GetConfigurationValue';

export const DISCORD_CALLBACK_MESSAGE = 'olympus-discord-code';

const AUTHORIZE_URL = 'https://discord.com/oauth2/authorize';
const AVATAR_CDN = 'https://cdn.discordapp.com';

export interface DiscordCallbackMessage {
    type: typeof DISCORD_CALLBACK_MESSAGE;
    code?: string;
    state?: string;
    error?: string;
}

export interface DiscordCallbackResult {
    code: string;
    error: string;
}

export const GetDiscordOAuthClientId = (): string => (GetConfigurationValue<string>('discord.oauth.client_id', '') ?? '').trim();

export const GetDiscordOAuthRedirectUri = (): string => (GetConfigurationValue<string>('discord.oauth.redirect_uri', '') ?? '').trim();

export const BuildDiscordAuthorizeUrl = (clientId: string, redirectUri: string, state: string): string => {
    const params = new URLSearchParams({
        client_id: clientId,
        response_type: 'code',
        scope: 'identify',
        prompt: 'none',
        redirect_uri: redirectUri,
        state
    });

    return `${AUTHORIZE_URL}?${params.toString()}`;
};

export const CreateDiscordOAuthState = (): string => {
    const bytes = new Uint8Array(16);

    window.crypto.getRandomValues(bytes);

    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
};

/* Only messages from our own origin, of our type and carrying the state we issued are trusted. */
export const ParseDiscordCallbackMessage = (data: unknown, origin: string, expectedOrigin: string, expectedState: string): DiscordCallbackResult | null => {
    if (origin !== expectedOrigin) return null;
    if (!data || typeof data !== 'object') return null;

    const message = data as Partial<DiscordCallbackMessage>;

    if (message.type !== DISCORD_CALLBACK_MESSAGE) return null;
    if (!expectedState || message.state !== expectedState) return null;

    const code = typeof message.code === 'string' ? message.code.trim() : '';
    const error = typeof message.error === 'string' ? message.error.trim() : '';

    if (!code && !error) return null;

    return { code, error: code ? '' : error || 'unknown' };
};

export const DiscordAvatarUrl = (discordId: string, avatar: string): string => {
    if (!discordId) return '';

    if (!avatar) {
        const index = Number(BigInt(discordId) >> 22n) % 6;

        return `${AVATAR_CDN}/embed/avatars/${index}.png`;
    }

    const extension = avatar.startsWith('a_') ? 'gif' : 'png';

    return `${AVATAR_CDN}/avatars/${discordId}/${avatar}.${extension}?size=64`;
};
