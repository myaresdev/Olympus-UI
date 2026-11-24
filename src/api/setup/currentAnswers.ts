import { GetConfiguration } from '@olympus/renderer';
import type { SetupAnswers } from './buildSetupConfig';
import type { SetupOverrides } from './setupApi';

const ASSET_BUNDLE_SUFFIX = /\/bundled\/?$/;

/**
 * What a hotel that already completed the setup is running with. The plugin rebuilds both files
 * from its template on every save, so a reopened setup has to start from these values or the
 * earlier choices (a custom socket address, the hotel name) would silently fall back to the defaults.
 */
export const answersFromConfig = (read: (key: string) => unknown, detected: SetupAnswers): SetupAnswers => {
    const text = (key: string): string => {
        const value = read(key);

        return typeof value === 'string' ? value.trim() : '';
    };
    const assetUrl = text('asset.url');

    return {
        socketUrl: text('socket.url') || detected.socketUrl,
        assetsUrl: (ASSET_BUNDLE_SUFFIX.test(assetUrl) ? assetUrl.replace(ASSET_BUNDLE_SUFFIX, '') : '') || detected.assetsUrl,
        assetsDir: detected.assetsDir,
        siteDir: detected.siteDir,
        ipHeader: detected.ipHeader,
        hotelName: text('hotel.name')
    };
};

/** A reopened setup does not reload the client: the saved keys go into the running configuration. */
export const applyOverridesToConfiguration = (overrides: SetupOverrides): void => {
    try {
        const configuration = GetConfiguration();

        for (const [key, value] of [...Object.entries(overrides.renderer), ...Object.entries(overrides.ui)]) configuration.setValue(key, value);
    } catch {}
};

export const currentAnswers = (detected: SetupAnswers): SetupAnswers => {
    try {
        const configuration = GetConfiguration();

        return answersFromConfig((key) => (configuration.definitions.has(key) ? configuration.getValue<unknown>(key, null) : null), detected);
    } catch {
        return detected;
    }
};
