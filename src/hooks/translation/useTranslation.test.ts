import { describe, expect, it } from 'vitest';
import { loadTextTranslationData, mergeTranslationPacks } from './useTranslation';

const packs: Record<string, Record<string, string>> = {
    'http://hotel/text_translate/ExternalTexts_en.json': { 'generic.ok': 'Ok', 'olympus.about.lead': 'hotel wins' },
    'http://localhost:3000/configuration/UITexts_en.jsonc.example': { 'olympus.about.lead': 'bundled', 'friendlist.dock.here': 'this room' }
};

const fetchPack = async (url: string) =>
{
    const pack = packs[url];

    if(!pack) throw new Error(`404 ${ url }`);

    return pack;
};

describe('translation packs', () =>
{
    it('merges the bundled UI pack with the hotel pack, hotel values winning', async () =>
    {
        const data = await loadTextTranslationData('en', 'http://hotel/text_translate/ExternalTexts_en.json', fetchPack);

        expect(data).toEqual({ 'generic.ok': 'Ok', 'olympus.about.lead': 'hotel wins', 'friendlist.dock.here': 'this room' });
    });

    it('still works when the hotel has no pack for that language', async () =>
    {
        const data = await loadTextTranslationData('en', 'http://hotel/text_translate/ExternalTexts_missing.json', fetchPack);

        expect(data).toEqual(packs['http://localhost:3000/configuration/UITexts_en.jsonc.example']);
    });

    it('fails only when neither pack can be loaded', async () =>
    {
        await expect(loadTextTranslationData('xx', 'http://hotel/nothing.json', fetchPack)).rejects.toThrow('404');
    });

    it('mergeTranslationPacks returns null when both sides are missing', () =>
    {
        expect(mergeTranslationPacks(null, null)).toBeNull();
        expect(mergeTranslationPacks({ a: '1' }, null)).toEqual({ a: '1' });
    });
});
