import {
    CUSTOM_BADGE_ACTION_DELETE,
    CUSTOM_BADGE_ACTION_SAVE,
    CustomBadgeDeleteComposer,
    CustomBadgeResultEvent,
    CustomBadgeSaveComposer,
    CustomBadgesEvent,
    CustomBadgesRequestComposer,
    CustomBadgeTextsEvent,
    CustomBadgeTextsRequestComposer,
    GetConfiguration,
    GetLocalizationManager,
    ICustomBadgeInfo
} from '@olympus/renderer';
import { awaitNitroResponse } from '../nitro-query/createNitroQuery';

export interface CustomBadgeRecord {
    badgeId: string;
    badgeCode: string;
    name: string;
    description: string;
    dateCreated: number;
    dateEdit: number;
    url: string;
}

export interface CustomBadgeListResponse {
    badges: CustomBadgeRecord[];
    max: number;
    badgeWidth: number;
    badgeHeight: number;
    maxBadgeSizeBytes: number;
    priceBadge?: number;
    currencyType?: number;
}

export interface CustomBadgeSaveBody {
    name: string;
    description: string;
    /* PNG 40x40, base64 without the data: prefix. */
    image: string;
}

export const CUSTOM_BADGE_WIDTH = 40;
export const CUSTOM_BADGE_HEIGHT = 40;

/* A refusal of the plugin: a stable code plus an already localized message. */
export type CodedError = Error & { code?: string };

export const codedError = (code: string, message: string): CodedError => {
    const error: CodedError = new Error(message);

    error.code = code || undefined;

    return error;
};

const DEFAULT_BADGE_URL = '/album1584/%badgename%.gif';

/* Custom badges are plain badge gifs written by the Olympus plugin into the
   album folder, so they resolve through badge.asset.url like any other badge. */
export const customBadgeUrl = (badgeId: string): string => {
    let template: string = DEFAULT_BADGE_URL;

    try {
        const config = GetConfiguration();
        const raw = config.getValue<string>('badge.asset.url', DEFAULT_BADGE_URL);
        const interpolated = (typeof raw === 'string') ? config.interpolate(raw) : null;

        if (typeof interpolated === 'string' && interpolated.length) template = interpolated;
    } catch {
        // No configuration to read yet: the default album path applies.
    }

    return template.replace(/%badgename%/g, encodeURIComponent(badgeId));
};

const toRecord = (badge: ICustomBadgeInfo): CustomBadgeRecord => ({
    badgeId: badge.badgeId,
    badgeCode: badge.badgeId,
    name: badge.name,
    description: badge.description,
    dateCreated: badge.dateCreated,
    dateEdit: badge.dateEdit,
    url: customBadgeUrl(badge.badgeId)
});

export const base64ToBytes = (base64: string): Uint8Array => {
    const clean = base64.replace(/^data:[^,]*,/, '');
    const binary = window.atob(clean);
    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    return bytes;
};

export const fetchCustomBadges = (): Promise<CustomBadgeListResponse> =>
    awaitNitroResponse<CustomBadgesEvent, CustomBadgeListResponse>({
        request: () => new CustomBadgesRequestComposer(),
        parser: CustomBadgesEvent,
        select: (event) => {
            const parser = event.getParser();

            return {
                badges: parser.badges.map(toRecord),
                max: parser.max,
                badgeWidth: CUSTOM_BADGE_WIDTH,
                badgeHeight: CUSTOM_BADGE_HEIGHT,
                maxBadgeSizeBytes: parser.maxBadgeSizeBytes,
                priceBadge: parser.price,
                currencyType: parser.currencyType
            };
        }
    });

/* The plugin answers every save/delete with one result packet tagged by action;
   a failure carries a stable code (too_large, limit_reached, not_enough_credits...)
   and an already localized message. */
const awaitResult = (action: number, request: () => CustomBadgeSaveComposer | CustomBadgeDeleteComposer): Promise<ICustomBadgeInfo> =>
    awaitNitroResponse<CustomBadgeResultEvent, ICustomBadgeInfo>({
        request,
        parser: CustomBadgeResultEvent,
        accept: (event) => event.getParser().action === action,
        select: (event) => {
            const parser = event.getParser();

            if (!parser.success) throw codedError(parser.errorCode, parser.errorMessage || 'Request failed.');

            return parser.badge;
        }
    });

const saveCustomBadge = async (badgeId: string, body: CustomBadgeSaveBody): Promise<CustomBadgeRecord> => {
    const png = base64ToBytes(body.image);
    const badge = await awaitResult(CUSTOM_BADGE_ACTION_SAVE, () => new CustomBadgeSaveComposer(badgeId, body.name, body.description, png));

    return toRecord(badge);
};

export const createCustomBadge = (body: CustomBadgeSaveBody): Promise<CustomBadgeRecord> => saveCustomBadge('', body);

export const updateCustomBadge = (badgeId: string, body: CustomBadgeSaveBody): Promise<CustomBadgeRecord> => saveCustomBadge(badgeId, body);

export const deleteCustomBadge = async (badgeId: string): Promise<void> => {
    await awaitResult(CUSTOM_BADGE_ACTION_DELETE, () => new CustomBadgeDeleteComposer(badgeId));
};

export const isCustomBadgeCode = (code: string | null | undefined): boolean => {
    if (!code) return false;
    return /^CUST[A-Z0-9]{5}-\d+$/.test(code);
};

let customBadgeTextsLoadPromise: Promise<void> | null = null;

const injectTextsIntoLocalization = (texts: Record<string, string> | null | undefined): void => {
    if (!texts) return;
    let manager: ReturnType<typeof GetLocalizationManager> | null = null;
    try {
        manager = GetLocalizationManager();
    } catch {
        return;
    }
    if (!manager || typeof manager.setValue !== 'function') return;
    for (const key of Object.keys(texts)) {
        const value = texts[key];
        if (typeof value === 'string') manager.setValue(key, value);
    }
};

export const ensureCustomBadgeTexts = (): Promise<void> => {
    if (customBadgeTextsLoadPromise) return customBadgeTextsLoadPromise;

    const load: Promise<void> = (async () => {
        try {
            const texts = await awaitNitroResponse<CustomBadgeTextsEvent, Record<string, string>>({
                request: () => new CustomBadgeTextsRequestComposer(),
                parser: CustomBadgeTextsEvent,
                select: (event) => {
                    const out: Record<string, string> = {};

                    for (const text of event.getParser().texts) {
                        out[`badge_name_${text.badgeId}`] = text.name || text.badgeId;
                        out[`badge_desc_${text.badgeId}`] = text.description || '';
                    }

                    return out;
                }
            });
            injectTextsIntoLocalization(texts);
        } catch {
            // A failed request must not stay cached, or the texts never load: the next call asks again.
            if (customBadgeTextsLoadPromise === load) customBadgeTextsLoadPromise = null;
        }
    })();

    customBadgeTextsLoadPromise = load;

    return load;
};

export const refreshCustomBadgeTexts = (): Promise<void> => {
    customBadgeTextsLoadPromise = null;
    return ensureCustomBadgeTexts();
};

export const setCustomBadgeText = (badgeId: string, name: string, description: string): void => {
    injectTextsIntoLocalization({
        [`badge_name_${badgeId}`]: name || badgeId,
        [`badge_desc_${badgeId}`]: description || ''
    });
};
