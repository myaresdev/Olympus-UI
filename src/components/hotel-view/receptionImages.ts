export type SceneImageField = 'backgroundUrl' | 'drapeUrl' | 'leftUrl' | 'rightUrl';

export const SCENE_IMAGE_FIELDS: Array<{ field: SceneImageField; label: string }> = [
    { field: 'backgroundUrl', label: 'Background' },
    { field: 'drapeUrl', label: 'Drape' },
    { field: 'leftUrl', label: 'Left image' },
    { field: 'rightUrl', label: 'Right image' }
];

const RECEPTION_PREFIX = '${images.url}/reception/';
const IMAGE_FILE = /\.(png|gif|webp|jpe?g)$/i;

// The artwork that ships with the default nitro-assets, used when the folder has
// no manifest.json (stack/reception-manifest.ps1 writes one).
export const RECEPTION_STOCK_IMAGES = [
    'US.png',
    'US_right.png',
    'US_top_right.png',
    'arrow_down.png',
    'au.png',
    'br.png',
    'br_large.png',
    'br_right.png',
    'ca.png',
    'ch.png',
    'de.png',
    'dk.png',
    'drape.png',
    'es.png',
    'fi.png',
    'fr.png',
    'hotelview.png',
    'hotelview2.png',
    'infobus.png',
    'it.png',
    'jp.png',
    'lobby.png',
    'nl.png',
    'no.png',
    'no_right.png',
    'peacefulpark.png',
    'picnic.png',
    'picnic2.png',
    'pool.png',
    'rooftop.png',
    'rooftop_pool.png',
    'ru.png',
    'se.png',
    'sg.png',
    'sg_right.png',
    'stretch_blue.png',
    'stretch_it.png',
    'sun.png',
    'ts.png',
    'uk.png'
];

export const receptionImageTemplate = (name: string) => RECEPTION_PREFIX + name;

export const receptionImageName = (url: string) => (url.startsWith(RECEPTION_PREFIX) ? decodeURIComponent(url.slice(RECEPTION_PREFIX.length)) : null);

export const parseReceptionManifest = (payload: unknown): string[] | null => {
    const list = Array.isArray(payload) ? payload : (payload as { images?: unknown } | null)?.images;

    if (!Array.isArray(list)) return null;

    const names = list.filter((entry): entry is string => typeof entry === 'string' && IMAGE_FILE.test(entry) && !entry.includes('/'));

    return Array.from(new Set(names)).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
};

export const loadReceptionImages = async (imagesUrl: string, fetchImpl: typeof fetch = fetch): Promise<string[]> => {
    if (!imagesUrl) return RECEPTION_STOCK_IMAGES;

    try {
        const response = await fetchImpl(`${imagesUrl.replace(/\/+$/, '')}/reception/manifest.json`, { cache: 'no-store' });

        if (!response.ok) return RECEPTION_STOCK_IMAGES;

        return parseReceptionManifest(await response.json()) ?? RECEPTION_STOCK_IMAGES;
    } catch {
        return RECEPTION_STOCK_IMAGES;
    }
};
