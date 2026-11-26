import { GetConfigurationValue } from '../../../../api';

/** A file of the SnowStorm folder in the configured image library. */
export const getSnowWarImageLibraryUrl = (path: string): string =>
{
    const imageLibraryUrl = GetConfigurationValue<string>('image.library.url', '');
    const baseUrl = imageLibraryUrl && !imageLibraryUrl.endsWith('/') ? `${imageLibraryUrl}/` : imageLibraryUrl;
    return `${baseUrl}snowstorm_client/${path}`;
};
