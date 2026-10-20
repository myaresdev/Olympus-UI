/**
 * A GIF or a voice message reaches the room as a chat line prefixed with a
 * marker (see ChatAttachments.java in the Olympus plugin). The bubble only
 * upgrades a marker line into media when the URL comes from a source we
 * control: Klipy's CDN for GIFs, the hotel's own voice folder for audio.
 * Anything else stays plain text, so a typed "[gif]https://evil" is harmless.
 */

export const GIF_MARKER = '[gif]';
export const VOICE_MARKER = '[voice]';

export const KLIPY_MEDIA_HOSTS = ['static.klipy.com', 'static1.klipy.com', 'static2.klipy.com'];
export const KLIPY_API_URL = 'https://api.klipy.com/api/v1';
export const KLIPY_PAGE_SIZE = 24;

export const MAX_VOICE_SECONDS = 30;
export const MAX_VOICE_BYTES = 400 * 1024;

export type ChatAttachment = { kind: 'gif'; url: string } | { kind: 'voice'; url: string };

const parseHttpsUrl = (raw: string): URL | null => {
    if (!raw || /\s/.test(raw)) return null;

    try {
        const url = new URL(raw);

        if (url.username || url.password) return null;

        return url;
    } catch {
        return null;
    }
};

export const isKlipyMediaUrl = (raw: string): boolean => {
    const url = parseHttpsUrl(raw);

    return !!url && url.protocol === 'https:' && KLIPY_MEDIA_HOSTS.includes(url.hostname.toLowerCase());
};

export const isVoiceUrl = (raw: string, voiceBaseUrl: string): boolean => {
    if (!voiceBaseUrl) return false;

    const url = parseHttpsUrl(raw);

    if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) return false;

    const base = voiceBaseUrl.endsWith('/') ? voiceBaseUrl : `${voiceBaseUrl}/`;
    const fileName = raw.slice(base.length);

    return raw.startsWith(base) && /^[0-9]+_[0-9]+\.webm$/.test(fileName);
};

export const parseChatAttachment = (text: string, voiceBaseUrl: string): ChatAttachment | null => {
    if (!text) return null;

    if (text.startsWith(GIF_MARKER)) {
        const url = text.slice(GIF_MARKER.length).trim();

        return isKlipyMediaUrl(url) ? { kind: 'gif', url } : null;
    }

    if (text.startsWith(VOICE_MARKER)) {
        const url = text.slice(VOICE_MARKER.length).trim();

        return isVoiceUrl(url, voiceBaseUrl) ? { kind: 'voice', url } : null;
    }

    return null;
};

export const formatSeconds = (seconds: number): string => {
    const whole = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(whole / 60);
    const rest = whole % 60;

    return `${minutes.toString().padStart(2, '0')}:${rest.toString().padStart(2, '0')}`;
};

/* ---------- Klipy ---------- */

export interface KlipyGif {
    id: string;
    title: string;
    previewUrl: string;
    previewWidth: number;
    previewHeight: number;
    sendUrl: string;
}

export interface KlipyPage {
    gifs: KlipyGif[];
    hasNext: boolean;
}

type KlipyRendition = { url?: string; width?: number; height?: number };
type KlipyFormat = Record<string, KlipyRendition | undefined>;
type KlipyFile = Record<string, KlipyFormat | undefined>;

const pickRendition = (file: KlipyFile, sizes: string[], formats: string[]): KlipyRendition | null => {
    for (const size of sizes) {
        const bucket = file?.[size];

        if (!bucket) continue;

        for (const format of formats) {
            const rendition = bucket[format];

            if (rendition?.url && isKlipyMediaUrl(rendition.url)) return rendition;
        }
    }

    return null;
};

export const toKlipyGif = (item: any): KlipyGif | null => {
    if (!item || typeof item !== 'object') return null;

    const file: KlipyFile = item.file || {};
    const preview = pickRendition(file, ['sm', 'xs', 'md', 'hd'], ['webp', 'gif']);
    const send = pickRendition(file, ['md', 'sm', 'hd', 'xs'], ['gif', 'webp']);

    if (!preview || !send) return null;

    return {
        id: String(item.id ?? item.slug ?? send.url),
        title: String(item.title || ''),
        previewUrl: preview.url,
        previewWidth: Number(preview.width) || 0,
        previewHeight: Number(preview.height) || 0,
        sendUrl: send.url
    };
};

export const parseKlipyPage = (payload: any): KlipyPage => {
    const data = payload?.data ?? payload;
    const rawItems: any[] = Array.isArray(data?.data) ? data.data : Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
    const gifs = rawItems.map(toKlipyGif).filter((gif): gif is KlipyGif => !!gif);

    return { gifs, hasNext: !!data?.has_next };
};

export const klipyRequestUrl = (appKey: string, endpoint: 'trending' | 'search', page: number, customerId: string, query = '', locale = ''): string => {
    const params = new URLSearchParams({
        page: String(page),
        per_page: String(KLIPY_PAGE_SIZE),
        customer_id: customerId
    });

    if (endpoint === 'search') params.set('q', query);
    if (locale) params.set('locale', locale);

    return `${KLIPY_API_URL}/${encodeURIComponent(appKey)}/gifs/${endpoint}?${params.toString()}`;
};

export const fetchKlipyPage = async (
    appKey: string,
    endpoint: 'trending' | 'search',
    page: number,
    customerId: string,
    query = '',
    locale = '',
    signal?: AbortSignal
): Promise<KlipyPage> => {
    const response = await fetch(klipyRequestUrl(appKey, endpoint, page, customerId, query, locale), { signal });

    if (!response.ok) throw new Error(`Klipy ${endpoint}: HTTP ${response.status}`);

    return parseKlipyPage(await response.json());
};

/* ---------- favourites (per browser) ---------- */

export const GIF_FAVOURITES_KEY = 'olympus-ui.chat.gif.favourites';
const MAX_FAVOURITES = 60;

export const readGifFavourites = (storage: Storage = window.localStorage): KlipyGif[] => {
    try {
        const parsed = JSON.parse(storage.getItem(GIF_FAVOURITES_KEY) || '[]');

        return Array.isArray(parsed) ? parsed.filter((gif) => gif && isKlipyMediaUrl(gif.sendUrl) && isKlipyMediaUrl(gif.previewUrl)) : [];
    } catch {
        return [];
    }
};

export const toggleGifFavourite = (gif: KlipyGif, favourites: KlipyGif[]): KlipyGif[] => {
    const without = favourites.filter((entry) => entry.id !== gif.id);

    if (without.length !== favourites.length) return without;

    return [gif, ...favourites].slice(0, MAX_FAVOURITES);
};

export const writeGifFavourites = (favourites: KlipyGif[], storage: Storage = window.localStorage): void => {
    storage.setItem(GIF_FAVOURITES_KEY, JSON.stringify(favourites));
};

/** A stable anonymous id per browser: Klipy uses it for its "recent" feed, we never send the username. */
export const klipyCustomerId = (storage: Storage = window.localStorage): string => {
    const key = 'olympus-ui.chat.gif.customer';
    let id = storage.getItem(key);

    if (!id) {
        id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
        storage.setItem(key, id);
    }

    return id;
};
