import { describe, expect, it, vi } from 'vitest';
import { freeReceptionImageName, loadReceptionImages, parseReceptionManifest, RECEPTION_STOCK_IMAGES, receptionFolderNotice, receptionImageFileName, receptionImageName, receptionImageTemplate, withReceptionImage } from './receptionImages';

const jsonResponse = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;
const noAnswer = async () => {
    throw new Error('timed out');
};
const listing = (names: string[], extra: object = {}) => async () => ({ available: true, uploadEnabled: true, maxBytes: 4194304, names, ...extra });

describe('parseReceptionManifest', () => {
    it('keeps image file names only, deduplicated and sorted', () => {
        expect(parseReceptionManifest(['it.png', 'readme.txt', 'drape.png', 'it.png', '../x.png', 42])).toEqual(['drape.png', 'it.png']);
    });

    it('accepts the { images } shape and rejects anything else', () => {
        expect(parseReceptionManifest({ images: ['pool.png'] })).toEqual(['pool.png']);
        expect(parseReceptionManifest({ nope: true })).toBeNull();
        expect(parseReceptionManifest('x')).toBeNull();
    });
});

describe('loadReceptionImages', () => {
    it('lists the real folder through the plugin, without asking the web server', async () => {
        const fetchImpl = vi.fn();

        await expect(loadReceptionImages('http://cms/images', listing(['pool.png', 'Terrazza nuova.png', 'pool.png']), fetchImpl)).resolves.toEqual({
            names: ['pool.png', 'Terrazza nuova.png'],
            source: 'folder',
            uploadEnabled: true,
            maxBytes: 4194304
        });
        expect(fetchImpl).not.toHaveBeenCalled();
    });

    it('keeps a read-only folder listed with uploads off', async () => {
        await expect(loadReceptionImages('', listing(['a.png'], { uploadEnabled: false }))).resolves.toMatchObject({ names: ['a.png'], source: 'folder', uploadEnabled: false });
    });

    it('reads manifest.json next to the images when the plugin does not answer', async () => {
        const fetchImpl = vi.fn(async () => jsonResponse(['b.png', 'a.png']));

        await expect(loadReceptionImages('http://cms/nitro-assets/images/', noAnswer, fetchImpl)).resolves.toEqual({ names: ['a.png', 'b.png'], source: 'fallback', fallbackReason: 'no_answer', uploadEnabled: false, maxBytes: 0 });
        expect(fetchImpl).toHaveBeenCalledWith('http://cms/nitro-assets/images/reception/manifest.json', { cache: 'no-store' });
    });

    it('reads the manifest when the emulator has no folder to list', async () => {
        const fetchImpl = vi.fn(async () => jsonResponse(['a.png']));

        await expect(loadReceptionImages('http://cms/images', listing([], { available: false, uploadEnabled: false }), fetchImpl)).resolves.toMatchObject({ names: ['a.png'], source: 'fallback', fallbackReason: 'no_folder' });
    });

    it('names the remedy that fits: update the plugin, set the folder, or fix its permissions', async () => {
        const fetchImpl = async () => jsonResponse(['a.png']);
        const outdated = receptionFolderNotice(await loadReceptionImages('http://cms/images', noAnswer, fetchImpl));
        const unset = receptionFolderNotice(await loadReceptionImages('http://cms/images', listing([], { available: false, uploadEnabled: false }), fetchImpl));
        const readOnly = receptionFolderNotice(await loadReceptionImages('', listing(['a.png'], { uploadEnabled: false })));

        expect(outdated).toContain('plugin is older than this gallery');
        expect(outdated).not.toContain('Reconfigure hotel');
        expect(unset).toContain('Reconfigure hotel');
        expect(readOnly).toContain('not writable');
        expect(receptionFolderNotice(await loadReceptionImages('', listing(['a.png'])))).toBe('');
    });

    it('falls back to the stock artwork when the manifest is missing or broken', async () => {
        const names = async (fetchImpl: typeof fetch, imagesUrl = 'http://cms/images') => (await loadReceptionImages(imagesUrl, noAnswer, fetchImpl)).names;

        await expect(names(async () => jsonResponse(null, false))).resolves.toBe(RECEPTION_STOCK_IMAGES);
        await expect(
            names(async () => {
                throw new Error('offline');
            })
        ).resolves.toBe(RECEPTION_STOCK_IMAGES);
        await expect(names(vi.fn(), '')).resolves.toBe(RECEPTION_STOCK_IMAGES);
    });
});

describe('upload names', () => {
    it('turns a picked file name into one the plugin accepts', () => {
        expect(receptionImageFileName('Terrazza d’ingresso moderna in pixel art.PNG')).toBe('Terrazza_d_ingresso_moderna_in_pixel_art.png');
        expect(receptionImageFileName('città di notte.jpeg')).toBe('citta_di_notte.jpeg');
        expect(receptionImageFileName('piazza_habbo-x4.webp')).toBe('piazza_habbo-x4.webp');
        expect(receptionImageFileName(`${'x'.repeat(80)}.gif`)).toBe(`${'x'.repeat(48)}.gif`);
        expect(receptionImageFileName('notes.txt')).toBeNull();
        expect(receptionImageFileName('---.png')).toBeNull();
    });

    it('numbers a name that is already in the folder, whatever its case', () => {
        expect(freeReceptionImageName('pool.png', ['lobby.png'])).toBe('pool.png');
        expect(freeReceptionImageName('pool.png', ['POOL.PNG'])).toBe('pool_2.png');
        expect(freeReceptionImageName('pool.png', ['pool.png', 'pool_2.png'])).toBe('pool_3.png');
        expect(freeReceptionImageName(`${'x'.repeat(48)}.png`, [`${'x'.repeat(48)}.png`])).toBe(`${'x'.repeat(46)}_2.png`);
    });

    it('adds an uploaded image to the sorted list once', () => {
        expect(withReceptionImage(['a.png', 'c.png'], 'B.png')).toEqual(['a.png', 'B.png', 'c.png']);
        expect(withReceptionImage(['a.png'], 'a.png')).toEqual(['a.png']);
    });
});

describe('reception templates', () => {
    it('round-trips a file name through the ${images.url} template', () => {
        const url = receptionImageTemplate('Hotel boutique.png');

        expect(url).toBe('${images.url}/reception/Hotel boutique.png');
        expect(receptionImageName(url)).toBe('Hotel boutique.png');
        expect(receptionImageName('https://elsewhere/x.png')).toBeNull();
    });
});
