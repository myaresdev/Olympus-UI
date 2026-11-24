import { GetConfiguration } from '@olympus/renderer';
import { getClientMode } from '../../secure-assets';

export type SetupOverrides = {
    renderer: Record<string, unknown>;
    ui: Record<string, unknown>;
    assets?: { dir: string };
    site?: { dir: string };
    proxy?: { 'ip.header'?: string; 'public.url'?: string };
};

export interface SetupState {
    completed: boolean;
    writable: boolean;
    loopback: boolean;
    discovered: {
        'base.url': string;
        'site.url': string;
        'assets.url': string;
        renderer: Record<string, string>;
        ui: Record<string, string>;
    };
    auth: {
        required: boolean;
        'min.rank': number;
        'token.accepted'?: boolean;
        account: { username: string; rank: number; allowed: boolean } | null;
    };
    emulator: { version: string; 'ws.port': number; tls: boolean };
    /** `dir` is absent when the emulator does not host that part itself. */
    assets: { present: boolean; dir?: string | null; folder?: string | null; 'badges.usable'?: boolean };
    /** `site` and `proxy` are absent on a plugin older than these settings. */
    site?: { folder?: string | null; usable?: boolean };
    proxy?: { 'ip.header': string; 'ip.headers.seen': string[]; 'public.url': string };
    ui: { dir?: string | null; 'configuration.dir': string };
}

export type ProbeResult = { url: string; ok: boolean; status?: number; error?: string };

export type FolderCheck = { dir: string; ok: boolean; error?: string };

export class SetupApiError extends Error {
    constructor(
        public readonly code: string,
        public readonly status: number
    ) {
        super(code);
    }
}

const TOKEN_HEADER = 'X-Olympus-Setup-Token';

const CONFIGURATION_SUFFIX = /\/configuration\/?$/;

/** The address the client loaded its configuration from: the one way to the emulator known to work from this browser. */
export const reachedEmulatorBase = (): string => {
    const configured = getClientMode().emulatorConfigBaseUrl ?? '';

    return CONFIGURATION_SUFFIX.test(configured) ? configured.replace(CONFIGURATION_SUFFIX, '') : '';
};

/* Behind a proxy that hides the public address the emulator proposes its own local one as `setup.api.url`. */
export const getSetupApiBase = (): string => {
    const reached = reachedEmulatorBase();

    if (reached) return reached;

    try {
        const configuration = GetConfiguration();

        if (configuration.definitions.has('setup.api.url')) {
            const configured = configuration.getValue<string>('setup.api.url', '');

            if (configured) return configured.replace(/\/$/, '');
        }
    } catch {}

    return window.location.origin;
};

const request = async <T>(path: string, token: string, init: RequestInit = {}): Promise<T> => {
    const headers: Record<string, string> = { Accept: 'application/json', ...((init.headers as Record<string, string>) ?? {}) };

    if (token) headers[TOKEN_HEADER] = token;

    const response = await fetch(`${getSetupApiBase()}${path}`, { ...init, headers, cache: 'no-store' });
    const payload = (await response.json().catch(() => null)) as (T & { ok?: boolean; error?: string }) | null;

    if (!response.ok) throw new SetupApiError(payload?.error ?? `http_${response.status}`, response.status);
    if (payload === null) throw new SetupApiError('invalid_response', response.status);

    return payload;
};

/**
 * The sso ticket tells the plugin whose password to ask for. On the first start it is still in the
 * client URL; once the client runs, bootstrap has moved it out of the address into the configuration.
 */
export const getSsoTicket = (): string => {
    const fromUrl = new URLSearchParams(window.location.search).get('sso');

    if (fromUrl) return fromUrl;

    try {
        const configuration = GetConfiguration();

        return configuration.definitions.has('sso.ticket') ? (configuration.getValue<string>('sso.ticket', '') ?? '') : '';
    } catch {
        return '';
    }
};

/** With a token the plugin also says whether it unlocks (`auth['token.accepted']`). */
export const getSetupState = (token = ''): Promise<SetupState> => {
    const sso = getSsoTicket();

    return request<SetupState>(`/api/setup/state${sso ? `?sso=${encodeURIComponent(sso)}` : ''}`, token);
};

export const authenticateSetup = (password: string): Promise<{ token: string; username: string }> =>
    request<{ ok: boolean; token: string; username: string }>('/api/setup/auth', '', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sso: getSsoTicket(), password })
    });

export const saveSetup = (overrides: SetupOverrides, token = ''): Promise<void> =>
    request<{ ok: boolean }>('/api/setup', token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(overrides)
    }).then(() => undefined);

export const resetSetup = (token = ''): Promise<void> => request<{ ok: boolean }>('/api/setup/reset', token, { method: 'POST' }).then(() => undefined);

export const probeUrl = (url: string, token = ''): Promise<ProbeResult> => request<ProbeResult>(`/api/setup/probe?url=${encodeURIComponent(url)}`, token);

/** Whether badges can be written below this assets folder, as seen from the emulator's machine. */
export const checkAssetsFolder = (dir: string, token = ''): Promise<FolderCheck> =>
    request<FolderCheck>(`/api/setup/assets-folder?dir=${encodeURIComponent(dir)}`, token);

/** Whether photos, thumbnails and voice messages can be written below this website folder. */
export const checkSiteFolder = (dir: string, token = ''): Promise<FolderCheck> =>
    request<FolderCheck>(`/api/setup/site-folder?dir=${encodeURIComponent(dir)}`, token);

/** Proposed config as the plugin serves it (template + discovered values), to be completed client-side. */
export const getProposedConfig = (name: 'renderer-config.json' | 'ui-config.json'): Promise<Record<string, unknown>> =>
    request<Record<string, unknown>>(`/configuration/${name}`, '');

const WS_TEST_TIMEOUT_MS = 5000;

export const testWebSocket = (url: string): Promise<boolean> =>
    new Promise((resolve) => {
        let socket: WebSocket;

        try {
            socket = new WebSocket(url);
        } catch {
            resolve(false);
            return;
        }

        const finish = (ok: boolean) => {
            clearTimeout(timer);
            socket.onopen = socket.onerror = socket.onclose = null;
            try {
                socket.close();
            } catch {}
            resolve(ok);
        };
        const timer = setTimeout(() => finish(false), WS_TEST_TIMEOUT_MS);

        socket.onopen = () => finish(true);
        socket.onerror = () => finish(false);
        socket.onclose = () => finish(false);
    });
