import { isLoopbackHost } from './emulatorUnreachable';
import type { SetupOverrides, SetupState } from './setupApi';

export interface SetupAnswers {
    socketUrl: string;
    assetsUrl: string;
    assetsDir: string;
    siteDir: string;
    ipHeader: string;
    hotelName: string;
}

/** Same list and order the plugin looks for on a request (SetupApi). */
export const PROXY_IP_HEADERS = ['CF-Connecting-IP', 'X-Real-IP', 'X-Forwarded-For'];

/** The usual headers plus the one in use, which may be a custom one. */
export const ipHeaderChoices = (ipHeader: string): string[] => (!ipHeader || PROXY_IP_HEADERS.includes(ipHeader) ? PROXY_IP_HEADERS : [...PROXY_IP_HEADERS, ipHeader]);

const ASSETS_FOLDER_SUFFIX = /[\\/]+nitro-assets[\\/]*$/i;

/** The stock layout keeps the assets inside the website's public folder, so one typed path gives both. */
export const siteDirFromAssetsDir = (assetsDir: string): string => {
    const dir = assetsDir.trim();

    return ASSETS_FOLDER_SUFFIX.test(dir) ? dir.replace(ASSETS_FOLDER_SUFFIX, '') : '';
};

/** The website folder follows the assets folder until the user types one of their own. */
export const siteDirAfterAssetsDir = (answers: SetupAnswers, assetsDir: string): string =>
    answers.siteDir.trim() === siteDirFromAssetsDir(answers.assetsDir) ? siteDirFromAssetsDir(assetsDir) : answers.siteDir;

const stripTrailingSlash = (value: string): string => value.trim().replace(/\/+$/, '');

/** Same layout the plugin derives from the assets directory (DiscoveredDefaults). */
export const rendererAssetKeys = (assetsUrl: string): Record<string, string> => {
    const base = stripTrailingSlash(assetsUrl);

    return {
        'asset.url': `${base}/bundled`,
        'image.library.url': `${base}/c_images/`,
        'hof.furni.url': `${base}/dcr/hof_furni`,
        'images.url': `${base}/images`,
        'gamedata.url': `${base}/gamedata`,
        'sounds.url': `${base}/sounds/%sample%.mp3`
    };
};

/**
 * A proxy that forwards no host leaves the emulator seeing itself on its local address, and a socket there
 * only opens on the emulator's machine: it is proposed on the host this browser reached the emulator at.
 */
const proposedSocketUrl = (state: SetupState, reachedBase: string): string => {
    const discovered = state.discovered.renderer['socket.url'] ?? '';

    try {
        const reached = new URL(reachedBase);

        if (!isLoopbackHost(new URL(discovered).hostname) || isLoopbackHost(reached.hostname)) return discovered;

        return `${reached.protocol === 'https:' || state.emulator.tls ? 'wss' : 'ws'}://${reached.hostname}:${state.emulator['ws.port']}`;
    } catch {
        return discovered;
    }
};

export const defaultAnswers = (state: SetupState, reachedBase = ''): SetupAnswers => ({
    socketUrl: proposedSocketUrl(state, reachedBase),
    assetsUrl: state.discovered['assets.url'] ?? '',
    assetsDir: state.assets.folder ?? '',
    siteDir: state.site?.folder ?? '',
    ipHeader: state.proxy?.['ip.header'] || state.proxy?.['ip.headers.seen'][0] || '',
    hotelName: ''
});

const sameAddress = (left: string, right: string): boolean => stripTrailingSlash(left).toLowerCase() === stripTrailingSlash(right).toLowerCase();

/**
 * Only the keys the user changed: everything else stays on the plugin's template + discovered values.
 * `reachedBase` is the address this browser reached the emulator at; when the emulator sees another one
 * (a proxy that forwards no host), it has to be told or the saved files would point at its local address.
 */
export const buildSetupConfig = (state: SetupState, answers: SetupAnswers, reachedBase = ''): SetupOverrides => {
    const renderer: Record<string, unknown> = {};
    const ui: Record<string, unknown> = {};
    const socketUrl = answers.socketUrl.trim();
    const assetsUrl = stripTrailingSlash(answers.assetsUrl);
    const assetsDir = answers.assetsDir.trim();
    const siteDir = answers.siteDir.trim();
    const ipHeader = answers.ipHeader.trim();
    const hotelName = answers.hotelName.trim();
    const overrides: SetupOverrides = { renderer, ui };
    const proxy: NonNullable<SetupOverrides['proxy']> = {};

    if (socketUrl && socketUrl !== state.discovered.renderer['socket.url']) renderer['socket.url'] = socketUrl;

    if (assetsUrl && assetsUrl !== stripTrailingSlash(state.discovered['assets.url'])) Object.assign(renderer, rendererAssetKeys(assetsUrl));

    if (hotelName) ui['hotel.name'] = hotelName;

    if (assetsDir && (assetsDir !== (state.assets.folder ?? '') || !state.assets['badges.usable'])) overrides.assets = { dir: assetsDir };

    if (siteDir && state.site && (siteDir !== (state.site.folder ?? '') || !state.site.usable)) overrides.site = { dir: siteDir };

    if (state.proxy && ipHeader !== state.proxy['ip.header']) proxy['ip.header'] = ipHeader;

    if (state.proxy && reachedBase && !sameAddress(reachedBase, state.discovered['base.url'])) proxy['public.url'] = stripTrailingSlash(reachedBase);

    if (Object.keys(proxy).length) overrides.proxy = proxy;

    return overrides;
};

/** What the plugin would write: proposal + overrides, flagged as completed. */
export const completeConfig = (proposal: Record<string, unknown>, overrides: Record<string, unknown>): Record<string, unknown> => {
    const result: Record<string, unknown> = { ...proposal };

    for (const [key, value] of Object.entries(overrides)) {
        if (value === null || value === undefined) delete result[key];
        else result[key] = value;
    }

    result['setup.completed'] = true;

    return result;
};
