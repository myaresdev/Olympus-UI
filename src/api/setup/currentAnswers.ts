import { GetConfiguration } from '@olympus/renderer';
import type { SetupAnswers } from './buildSetupConfig';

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
        hotelName: text('hotel.name')
    };
};

export const currentAnswers = (detected: SetupAnswers): SetupAnswers => {
    try {
        const configuration = GetConfiguration();

        return answersFromConfig((key) => (configuration.definitions.has(key) ? configuration.getValue<unknown>(key, null) : null), detected);
    } catch {
        return detected;
    }
};
