import { GetLocalizationManager } from '@olympus/renderer';
import { GetConfigurationValue } from './GetConfigurationValue';

export const DEFAULT_HOTEL_NAME = 'Habbo';

// Standalone "Habbo"/"Habbos" only: compounds like Habboween or HabboClub are event/brand names.
const HOTEL_NAME_PATTERN = /\bHabbos?\b/g;

export function GetHotelName(): string {
    const name = GetConfigurationValue<string>('hotel.name', DEFAULT_HOTEL_NAME);

    return typeof name === 'string' && name.trim().length ? name.trim() : DEFAULT_HOTEL_NAME;
}

export function BrandText(text: string, hotelName: string = GetHotelName()): string {
    if (!text || hotelName === DEFAULT_HOTEL_NAME) return text;

    return text.replace(HOTEL_NAME_PATTERN, hotelName);
}

export function BrandTextMap(values: Map<string, string>, hotelName: string = GetHotelName()): Map<string, string> {
    if (hotelName === DEFAULT_HOTEL_NAME) return values;

    for (const [key, value] of values) {
        if (typeof value !== 'string') continue;

        const branded = value.replace(HOTEL_NAME_PATTERN, hotelName);

        if (branded !== value) values.set(key, branded);
    }

    return values;
}

// Runs once after the localization manager loaded ExternalTexts/UITexts, so every
// consumer (renderer included) sees the hotel name without touching the gamedata files.
export function ApplyHotelNameToTexts(): void {
    const hotelName = GetHotelName();

    if (hotelName === DEFAULT_HOTEL_NAME) return;

    const manager = GetLocalizationManager();

    for (const key of manager.getKeysWithPrefix('')) {
        const value = manager.getValue(key, false);

        if (typeof value !== 'string') continue;

        const branded = value.replace(HOTEL_NAME_PATTERN, hotelName);

        if (branded !== value) manager.setValue(key, branded);
    }
}
