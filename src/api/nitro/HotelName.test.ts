import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    config: new Map<string, unknown>(),
    texts: new Map<string, string>()
}));

vi.mock('@olympus/renderer', () => ({
    GetConfiguration: () => ({
        getValue: (key: string, fallback: unknown) => (mocks.config.has(key) ? mocks.config.get(key) : fallback),
        definitions: mocks.config
    }),
    GetLocalizationManager: () => ({
        getKeysWithPrefix: (prefix: string) => Array.from(mocks.texts.keys()).filter((key) => key.startsWith(prefix)),
        getValue: (key: string) => mocks.texts.get(key) ?? key,
        setValue: (key: string, value: string) => mocks.texts.set(key, value)
    })
}));

import { ApplyHotelNameToTexts, BrandText, BrandTextMap, GetHotelName, HotelAppName, HotelIconsCommand } from './HotelName';

describe('hotel name', () => {
    beforeEach(() => {
        mocks.config.clear();
        mocks.texts.clear();
    });

    it('falls back to Habbo when hotel.name is missing or blank', () => {
        expect(GetHotelName()).toBe('Habbo');
        mocks.config.set('hotel.name', '   ');
        expect(GetHotelName()).toBe('Habbo');
    });

    it('replaces the standalone word only, keeping event and brand compounds', () => {
        mocks.config.set('hotel.name', 'Olympus');
        expect(BrandText('Welcome to Habbo Hotel, Habbos!')).toBe('Welcome to Olympus Hotel, Olympus!');
        expect(BrandText('Habboween in HabboClub, Habbo.')).toBe('Habboween in HabboClub, Olympus.');
        expect(BrandText('')).toBe('');
    });

    it('is a no-op while the hotel is still called Habbo', () => {
        const text = 'Your Habbo';
        expect(BrandText(text)).toBe(text);
        const values = new Map([['k', text]]);
        expect(BrandTextMap(values).get('k')).toBe(text);
        mocks.texts.set('k', text);
        ApplyHotelNameToTexts();
        expect(mocks.texts.get('k')).toBe(text);
    });

    it('fills %hotel% whatever the hotel is called, inside compounds too', () => {
        expect(BrandText('%hotel% Camera')).toBe('Habbo Camera');
        mocks.config.set('hotel.name', 'Bobba');
        expect(BrandText('%hotel%zapp')).toBe('Bobbazapp');
        mocks.texts.set('t', 'Fotocamera %hotel%');
        ApplyHotelNameToTexts();
        expect(mocks.texts.get('t')).toBe('Fotocamera Bobba');
        expect(BrandTextMap(new Map([['p', '%hotel%gram']])).get('p')).toBe('Bobbagram');
    });

    it('names the Habbicons after the hotel, leaving paths and keys alone', () => {
        expect(BrandText('Habbicons')).toBe('Habbicons');
        mocks.config.set('hotel.name', 'Olympus');
        expect(BrandText('Habbicons')).toBe('Olympusicons');
        expect(BrandText('Ti ha inviato un habbicon')).toBe('Ti ha inviato un Olympusicon');
        expect(BrandText('NUOVO IN HABBO: Habbicons! Colleziona i set di Habbicon.')).toBe('NUOVO IN HABBO: Olympusicons! Colleziona i set di Olympusicon.');
        expect(BrandText('Usa un Habbicon (:habbicon <id>)')).toBe('Usa un Olympusicon (:olympusicon <id>)');
        expect(BrandText('/habbicons/default/habbicons.json')).toBe('/habbicons/default/habbicons.json');
        expect(BrandText('habbicon.search.results %habbicon_name%')).toBe('habbicon.search.results %habbicon_name%');
        expect(BrandText('Ik ben Habbiconisch')).toBe('Ik ben Habbiconisch');

        mocks.texts.set('habbicon_book.title', 'Collezione Habbicons');
        ApplyHotelNameToTexts();
        expect(mocks.texts.get('habbicon_book.title')).toBe('Collezione Olympusicons');
        expect(BrandTextMap(new Map([['p', 'Habbicon']])).get('p')).toBe('Olympusicon');
    });

    it('lowers an all-caps hotel name inside the Habbicons compound only', () => {
        mocks.config.set('hotel.name', 'OLYMPUS');
        expect(BrandText('Habbo: i tuoi Habbicons')).toBe('OLYMPUS: i tuoi Olympusicons');
        mocks.config.set('hotel.name', 'HabboX');
        expect(BrandText('Habbicon')).toBe('HabboXicon');
    });

    it('names the Habbicon command after the hotel, in lower case and without spaces', () => {
        expect(HotelIconsCommand()).toBe('habbicon');
        expect(BrandText('Usa un Habbicon (:habbicon <id>)')).toBe('Usa un Habbicon (:habbicon <id>)');
        mocks.config.set('hotel.name', 'OLYMPUS');
        expect(HotelIconsCommand()).toBe('olympusicon');
        expect(BrandText('Scrivi :HABBICON 3 oppure :habbicon.')).toBe('Scrivi :olympusicon 3 oppure :olympusicon.');
        expect(BrandText(':habbicons')).toBe(':habbicons');
        expect(HotelIconsCommand('My Hotel')).toBe('myhotelicon');
        expect(HotelIconsCommand('***')).toBe('habbicon');
    });

    it('names the phone apps after the hotel', () => {
        mocks.config.set('hotel.name', 'Bobba');
        expect(HotelAppName('camera')).toBe('Bobba Camera');
        expect(HotelAppName('messenger')).toBe('Bobbazapp');
        expect(HotelAppName('gram')).toBe('Bobbagram');
        expect(HotelAppName('camera', 'Habbo')).toBe('Habbo Camera');
    });

    it('rewrites loaded texts and translation packs in place', () => {
        mocks.config.set('hotel.name', 'Olympus');
        mocks.texts.set('a', 'Habbo Club');
        mocks.texts.set('b', 'no brand here');
        ApplyHotelNameToTexts();
        expect(mocks.texts.get('a')).toBe('Olympus Club');
        expect(mocks.texts.get('b')).toBe('no brand here');

        const pack = BrandTextMap(new Map([['c', 'Other Habbos']]));
        expect(pack.get('c')).toBe('Other Olympus');
    });
});
