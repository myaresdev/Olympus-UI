import { describe, expect, it, vi } from 'vitest';
import { loadReceptionImages, parseReceptionManifest, RECEPTION_STOCK_IMAGES, receptionImageName, receptionImageTemplate } from './receptionImages';

const jsonResponse = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;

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
    it('reads manifest.json next to the images', async () => {
        const fetchImpl = vi.fn(async () => jsonResponse(['b.png', 'a.png']));

        await expect(loadReceptionImages('http://cms/nitro-assets/images/', fetchImpl)).resolves.toEqual(['a.png', 'b.png']);
        expect(fetchImpl).toHaveBeenCalledWith('http://cms/nitro-assets/images/reception/manifest.json', { cache: 'no-store' });
    });

    it('falls back to the stock artwork when the manifest is missing or broken', async () => {
        await expect(loadReceptionImages('http://cms/images', async () => jsonResponse(null, false))).resolves.toBe(RECEPTION_STOCK_IMAGES);
        await expect(
            loadReceptionImages('http://cms/images', async () => {
                throw new Error('offline');
            })
        ).resolves.toBe(RECEPTION_STOCK_IMAGES);
        await expect(loadReceptionImages('', vi.fn())).resolves.toBe(RECEPTION_STOCK_IMAGES);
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
