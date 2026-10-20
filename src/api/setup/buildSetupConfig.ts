import type { SetupOverrides, SetupState } from './setupApi';

export interface SetupAnswers {
    socketUrl: string;
    assetsUrl: string;
    hotelName: string;
}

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

export const defaultAnswers = (state: SetupState): SetupAnswers => ({
    socketUrl: state.discovered.renderer['socket.url'] ?? '',
    assetsUrl: state.discovered['assets.url'] ?? '',
    hotelName: ''
});

/** Only the keys the user changed: everything else stays on the plugin's template + discovered values. */
export const buildSetupConfig = (state: SetupState, answers: SetupAnswers): SetupOverrides => {
    const renderer: Record<string, unknown> = {};
    const ui: Record<string, unknown> = {};
    const socketUrl = answers.socketUrl.trim();
    const assetsUrl = stripTrailingSlash(answers.assetsUrl);
    const hotelName = answers.hotelName.trim();

    if (socketUrl && socketUrl !== state.discovered.renderer['socket.url']) renderer['socket.url'] = socketUrl;

    if (assetsUrl && assetsUrl !== stripTrailingSlash(state.discovered['assets.url'])) Object.assign(renderer, rendererAssetKeys(assetsUrl));

    if (hotelName) ui['hotel.name'] = hotelName;

    return { renderer, ui };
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
