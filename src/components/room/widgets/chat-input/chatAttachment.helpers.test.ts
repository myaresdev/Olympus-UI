import { describe, expect, it } from 'vitest';
import {
    formatSeconds,
    isKlipyMediaUrl,
    isVoiceUrl,
    klipyRequestUrl,
    parseChatAttachment,
    parseKlipyPage,
    readGifFavourites,
    toggleGifFavourite,
    writeGifFavourites
} from './chatAttachment.helpers';

const VOICE_BASE = 'http://127.0.0.1:8080/usercontent/voice/';

class MemoryStorage implements Storage {
    private map = new Map<string, string>();
    get length() {
        return this.map.size;
    }
    clear() {
        this.map.clear();
    }
    getItem(key: string) {
        return this.map.has(key) ? this.map.get(key) : null;
    }
    key(index: number) {
        return [...this.map.keys()][index] ?? null;
    }
    removeItem(key: string) {
        this.map.delete(key);
    }
    setItem(key: string, value: string) {
        this.map.set(key, value);
    }
}

describe('isKlipyMediaUrl', () => {
    it('accepts only https on the Klipy CDN hosts', () => {
        expect(isKlipyMediaUrl('https://static.klipy.com/ii/a/b.gif')).toBe(true);
        expect(isKlipyMediaUrl('https://static1.klipy.com/ii/a/b.webp')).toBe(true);
        expect(isKlipyMediaUrl('https://STATIC2.klipy.com/x.gif')).toBe(true);
        expect(isKlipyMediaUrl('http://static.klipy.com/x.gif')).toBe(false);
        expect(isKlipyMediaUrl('https://klipy.com/x.gif')).toBe(false);
        expect(isKlipyMediaUrl('https://static.klipy.com.evil.io/x.gif')).toBe(false);
        expect(isKlipyMediaUrl('https://evil.io/static.klipy.com/x.gif')).toBe(false);
        expect(isKlipyMediaUrl('https://user@static.klipy.com/x.gif')).toBe(false);
        expect(isKlipyMediaUrl('https://static.klipy.com/x.gif ciao')).toBe(false);
        expect(isKlipyMediaUrl('javascript:alert(1)')).toBe(false);
        expect(isKlipyMediaUrl('')).toBe(false);
    });
});

describe('isVoiceUrl', () => {
    it('accepts only <userId>_<timestamp>.webm under the configured base', () => {
        expect(isVoiceUrl(`${VOICE_BASE}7_1700000000.webm`, VOICE_BASE)).toBe(true);
        expect(isVoiceUrl(`${VOICE_BASE}7_1700000000.webm`, 'http://127.0.0.1:8080/usercontent/voice')).toBe(true);
        expect(isVoiceUrl(`${VOICE_BASE}../camera/7_1.png`, VOICE_BASE)).toBe(false);
        expect(isVoiceUrl(`${VOICE_BASE}7_1.webm?x=1`, VOICE_BASE)).toBe(false);
        expect(isVoiceUrl('http://evil.io/usercontent/voice/7_1.webm', VOICE_BASE)).toBe(false);
        expect(isVoiceUrl(`${VOICE_BASE}7_1.webm`, '')).toBe(false);
    });
});

describe('parseChatAttachment', () => {
    it('upgrades marker lines only for trusted media', () => {
        expect(parseChatAttachment('[gif]https://static.klipy.com/a.gif', VOICE_BASE)).toEqual({ kind: 'gif', url: 'https://static.klipy.com/a.gif' });
        expect(parseChatAttachment(`[voice]${VOICE_BASE}7_1.webm`, VOICE_BASE)).toEqual({ kind: 'voice', url: `${VOICE_BASE}7_1.webm` });
        expect(parseChatAttachment('[gif]https://evil.io/a.gif', VOICE_BASE)).toBeNull();
        expect(parseChatAttachment('[voice]http://evil.io/7_1.webm', VOICE_BASE)).toBeNull();
        expect(parseChatAttachment('ciao [gif]https://static.klipy.com/a.gif', VOICE_BASE)).toBeNull();
        expect(parseChatAttachment('ciao a tutti', VOICE_BASE)).toBeNull();
        expect(parseChatAttachment('', VOICE_BASE)).toBeNull();
    });
});

describe('formatSeconds', () => {
    it('renders mm:ss', () => {
        expect(formatSeconds(0)).toBe('00:00');
        expect(formatSeconds(7.9)).toBe('00:07');
        expect(formatSeconds(65)).toBe('01:05');
        expect(formatSeconds(-3)).toBe('00:00');
    });
});

describe('klipyRequestUrl', () => {
    it('targets the trending and search endpoints with the app key in the path', () => {
        expect(klipyRequestUrl('KEY', 'trending', 2, 'cust')).toBe('https://api.klipy.com/api/v1/KEY/gifs/trending?page=2&per_page=24&customer_id=cust');
        expect(klipyRequestUrl('KEY', 'search', 1, 'cust', 'ciao mondo', 'it')).toBe(
            'https://api.klipy.com/api/v1/KEY/gifs/search?page=1&per_page=24&customer_id=cust&q=ciao+mondo&locale=it'
        );
    });
});

describe('parseKlipyPage', () => {
    const item = (id: number, host = 'static.klipy.com') => ({
        id,
        title: `gif ${id}`,
        file: {
            hd: { gif: { url: `https://${host}/${id}/hd.gif`, width: 480, height: 360 } },
            md: { gif: { url: `https://${host}/${id}/md.gif`, width: 240, height: 180 } },
            sm: { webp: { url: `https://${host}/${id}/sm.webp`, width: 120, height: 90 }, gif: { url: `https://${host}/${id}/sm.gif` } }
        }
    });

    it('maps the documented envelope to preview + send renditions', () => {
        const page = parseKlipyPage({ result: true, data: { data: [item(1), item(2)], current_page: 1, per_page: 24, has_next: true } });

        expect(page.hasNext).toBe(true);
        expect(page.gifs).toHaveLength(2);
        expect(page.gifs[0]).toEqual({
            id: '1',
            title: 'gif 1',
            previewUrl: 'https://static.klipy.com/1/sm.webp',
            previewWidth: 120,
            previewHeight: 90,
            sendUrl: 'https://static.klipy.com/1/md.gif'
        });
    });

    it('drops items whose media is not on the Klipy CDN and tolerates odd payloads', () => {
        expect(parseKlipyPage({ data: { data: [item(1, 'evil.io')], has_next: false } }).gifs).toEqual([]);
        expect(parseKlipyPage(null)).toEqual({ gifs: [], hasNext: false });
        expect(parseKlipyPage({ data: { data: [null, 'x', {}] } })).toEqual({ gifs: [], hasNext: false });
    });
});

describe('favourites', () => {
    const gif = (id: string) => ({
        id,
        title: id,
        previewUrl: `https://static.klipy.com/${id}/sm.webp`,
        previewWidth: 1,
        previewHeight: 1,
        sendUrl: `https://static.klipy.com/${id}/md.gif`
    });

    it('toggles and persists, newest first, ignoring tampered entries', () => {
        const storage = new MemoryStorage();

        let favourites = toggleGifFavourite(gif('a'), []);
        favourites = toggleGifFavourite(gif('b'), favourites);
        expect(favourites.map((entry) => entry.id)).toEqual(['b', 'a']);

        favourites = toggleGifFavourite(gif('a'), favourites);
        expect(favourites.map((entry) => entry.id)).toEqual(['b']);

        writeGifFavourites([...favourites, { ...gif('evil'), sendUrl: 'https://evil.io/x.gif' }], storage);
        expect(readGifFavourites(storage).map((entry) => entry.id)).toEqual(['b']);

        storage.setItem('olympus-ui.chat.gif.favourites', '{not json');
        expect(readGifFavourites(storage)).toEqual([]);
    });
});
