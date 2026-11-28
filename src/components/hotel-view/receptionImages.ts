export type SceneImageField = 'backgroundUrl' | 'drapeUrl' | 'leftUrl' | 'rightUrl';

export const SCENE_IMAGE_FIELDS: Array<{ field: SceneImageField; label: string }> = [
    { field: 'backgroundUrl', label: 'Background' },
    { field: 'drapeUrl', label: 'Drape' },
    { field: 'leftUrl', label: 'Left image' },
    { field: 'rightUrl', label: 'Right image' }
];

const RECEPTION_PREFIX = '${images.url}/reception/';
const IMAGE_FILE = /\.(png|gif|webp|jpe?g)$/i;

// The artwork that ships with the default nitro-assets: the last resort when neither the
// plugin nor a manifest.json next to the images lists the folder.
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

const sortImageNames = (names: string[]) => Array.from(new Set(names)).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

export const parseReceptionManifest = (payload: unknown): string[] | null => {
    const list = Array.isArray(payload) ? payload : (payload as { images?: unknown } | null)?.images;

    if (!Array.isArray(list)) return null;

    return sortImageNames(list.filter((entry): entry is string => typeof entry === 'string' && IMAGE_FILE.test(entry) && !entry.includes('/')));
};

const loadReceptionManifest = async (imagesUrl: string, fetchImpl: typeof fetch): Promise<string[]> => {
    if (!imagesUrl) return RECEPTION_STOCK_IMAGES;

    try {
        const response = await fetchImpl(`${imagesUrl.replace(/\/+$/, '')}/reception/manifest.json`, { cache: 'no-store' });

        if (!response.ok) return RECEPTION_STOCK_IMAGES;

        return parseReceptionManifest(await response.json()) ?? RECEPTION_STOCK_IMAGES;
    } catch {
        return RECEPTION_STOCK_IMAGES;
    }
};

/** What the plugin answers about images/reception on the emulator's machine. */
export interface ReceptionFolderListing {
    available: boolean;
    uploadEnabled: boolean;
    maxBytes: number;
    names: string[];
}

export interface ReceptionImageFolder {
    names: string[];
    /** `folder`: the plugin read the real folder. `fallback`: manifest.json or the stock list. */
    source: 'folder' | 'fallback';
    /** Why the fallback applies: the plugin never answered (it predates the packet), or it has no folder to read. */
    fallbackReason?: 'no_answer' | 'no_folder';
    uploadEnabled: boolean;
    maxBytes: number;
}

// The folder lives on the emulator's machine, so the plugin is the only one that sees what
// is really in it. A plugin that predates the packet never answers: the request times out
// and the gallery falls back to what the web server can tell.
export const loadReceptionImages = async (imagesUrl: string, requestFolder: () => Promise<ReceptionFolderListing>, fetchImpl: typeof fetch = fetch): Promise<ReceptionImageFolder> => {
    let fallbackReason: ReceptionImageFolder['fallbackReason'] = 'no_folder';

    try {
        const listing = await requestFolder();

        if (listing.available) return { names: sortImageNames(listing.names), source: 'folder', uploadEnabled: listing.uploadEnabled, maxBytes: listing.maxBytes };
    } catch {
        fallbackReason = 'no_answer';
    }

    return { names: await loadReceptionManifest(imagesUrl, fetchImpl), source: 'fallback', fallbackReason, uploadEnabled: false, maxBytes: 0 };
};

// The two fallbacks have different remedies: sending the owner to the setup wizard for a
// plugin that is merely out of date reads as a setting that does not stick.
export const receptionFolderNotice = (folder: ReceptionImageFolder): string => {
    if (folder.uploadEnabled) return '';
    if (folder.source === 'folder') return 'Uploads are off: this folder is not writable on the emulator\'s machine.';
    if (folder.fallbackReason === 'no_answer') return 'The emulator did not answer: its Olympus UI plugin is older than this gallery. Until the plugin is updated and the emulator restarted, images added to the folder are missing here and uploads are off.';

    return 'The emulator has no assets folder to read: images added to it are missing here and uploads are off. The folder is set in Settings → Reconfigure hotel.';
};

export const RECEPTION_UPLOAD_ACCEPT = 'image/png,image/gif,image/webp,image/jpeg';

const UPLOAD_STEM_LENGTH = 48;

/** The name a picked file gets in the folder: the plugin takes letters, digits, - and _ only. */
export const receptionImageFileName = (fileName: string): string | null => {
    const extension = IMAGE_FILE.exec(fileName)?.[0].toLowerCase();

    if (!extension) return null;

    const stem = fileName
        .slice(0, -extension.length)
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Za-z0-9_-]+/g, '_')
        .replace(/^[_-]+|[_-]+$/g, '')
        .slice(0, UPLOAD_STEM_LENGTH);

    return stem ? stem + extension : null;
};

/** The plugin never overwrites, whatever the letter case: a taken name gets a numeric suffix. */
export const freeReceptionImageName = (name: string, taken: string[]): string => {
    const used = new Set(taken.map((entry) => entry.toLowerCase()));

    if (!used.has(name.toLowerCase())) return name;

    const dot = name.lastIndexOf('.');
    const extension = name.slice(dot);

    for (let copy = 2; ; copy++) {
        const suffix = `_${copy}`;
        const candidate = name.slice(0, dot).slice(0, UPLOAD_STEM_LENGTH - suffix.length) + suffix + extension;

        if (!used.has(candidate.toLowerCase())) return candidate;
    }
};

export const withReceptionImage = (names: string[], name: string) => sortImageNames([...names, name]);
