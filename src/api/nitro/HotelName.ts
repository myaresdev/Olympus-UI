import { GetLocalizationManager } from '@olympus/renderer';
import { GetConfigurationValue } from './GetConfigurationValue';

export const DEFAULT_HOTEL_NAME = 'Habbo';

// Standalone "Habbo"/"Habbos" only: compounds like Habboween or HabboClub are event/brand names.
const HOTEL_NAME_PATTERN = /\bHabbos?\b/g;

// Texts that need the hotel name inside a compound (the phone apps) spell it out as %hotel%.
const HOTEL_PLACEHOLDER = /%hotel%/g;

export function GetHotelName(): string {
    const name = GetConfigurationValue<string>('hotel.name', DEFAULT_HOTEL_NAME);

    return typeof name === 'string' && name.trim().length ? name.trim() : DEFAULT_HOTEL_NAME;
}

export type HotelApp = 'camera' | 'messenger' | 'gram';

/** The phone apps carry the hotel name: "Bobba Camera", "Bobbazapp", "Bobbagram" for a hotel called Bobba. */
export function HotelAppName(app: HotelApp, hotelName: string = GetHotelName()): string {
    switch (app) {
        case 'camera':
            return `${hotelName} Camera`;
        case 'messenger':
            return `${hotelName}zapp`;
        case 'gram':
            return `${hotelName}gram`;
    }
}

const brand = (text: string, hotelName: string): string => {
    const named = text.replace(HOTEL_PLACEHOLDER, hotelName);

    return hotelName === DEFAULT_HOTEL_NAME ? named : named.replace(HOTEL_NAME_PATTERN, hotelName);
};

export function BrandText(text: string, hotelName: string = GetHotelName()): string {
    if (!text) return text;

    return brand(text, hotelName);
}

export function BrandTextMap(values: Map<string, string>, hotelName: string = GetHotelName()): Map<string, string> {
    for (const [key, value] of values) {
        if (typeof value !== 'string') continue;

        const branded = brand(value, hotelName);

        if (branded !== value) values.set(key, branded);
    }

    return values;
}

// Runs once after the localization manager loaded ExternalTexts/UITexts, so every
// consumer (renderer included) sees the hotel name without touching the gamedata files.
export function ApplyHotelNameToTexts(): void {
    const hotelName = GetHotelName();
    const manager = GetLocalizationManager();

    for (const key of manager.getKeysWithPrefix('')) {
        const value = manager.getValue(key, false);

        if (typeof value !== 'string') continue;

        const branded = brand(value, hotelName);

        if (branded !== value) manager.setValue(key, branded);
    }
}
