import { GetLocalizationManager } from '@olympus/renderer';
import { GetConfigurationValue } from './GetConfigurationValue';

export const DEFAULT_HOTEL_NAME = 'Habbo';

// Standalone "Habbo"/"Habbos" only: compounds like Habboween or HabboClub are event/brand names.
const HOTEL_NAME_PATTERN = /\bHabbos?\b/g;

// Texts that need the hotel name inside a compound (the phone apps) spell it out as %hotel%.
const HOTEL_PLACEHOLDER = /%hotel%/g;

// "Habbicons" become "<hotel>icons" wherever a text names them. The word after '/' or '.' is an
// asset path or a text key and stays as it is; after ':' it is the command, renamed on its own.
const HOTEL_ICONS_PATTERN = /(^|[^\w:/.])Habbicon(s?)(?!\w|\.\w)/gi;

export const DEFAULT_ICONS_COMMAND = 'habbicon';

const ICONS_COMMAND_PATTERN = /:habbicon(?!\w)/gi;

// An all-caps hotel name reads as a typo inside a compound: OLYMPUS gives Olympusicons, not OLYMPUSicons.
const compoundStem = (hotelName: string): string => {
    const allCaps = hotelName.length > 1 && hotelName === hotelName.toUpperCase() && hotelName !== hotelName.toLowerCase();

    return allCaps ? hotelName.charAt(0) + hotelName.slice(1).toLowerCase() : hotelName;
};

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

/** The chat command follows the hotel: ":olympusicon" for a hotel called Olympus. ":habbicon" keeps working. */
export function HotelIconsCommand(hotelName: string = GetHotelName()): string {
    if (hotelName === DEFAULT_HOTEL_NAME) return DEFAULT_ICONS_COMMAND;

    const stem = hotelName.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

    return stem ? `${stem}icon` : DEFAULT_ICONS_COMMAND;
}

const brand = (text: string, hotelName: string): string => {
    const named = text.replace(HOTEL_PLACEHOLDER, hotelName);

    if (hotelName === DEFAULT_HOTEL_NAME) return named;

    const stem = compoundStem(hotelName);

    return named
        .replace(HOTEL_NAME_PATTERN, hotelName)
        .replace(HOTEL_ICONS_PATTERN, (_match, before: string, plural: string) => `${before}${stem}icon${plural}`)
        .replace(ICONS_COMMAND_PATTERN, `:${HotelIconsCommand(hotelName)}`);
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
