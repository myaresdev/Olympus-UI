import {
    BADGE_ADMIN_ACTION_RARITY,
    BADGE_ADMIN_ACTION_UPLOAD,
    BadgeAdminPageEvent,
    BadgeAdminRequestComposer,
    BadgeAdminResultEvent,
    BadgeAdminSetRarityComposer,
    BadgeAdminUploadComposer,
    IBadgeAdminEntry,
    IBadgeAdminPage
} from '@olympus/renderer';
import { awaitNitroResponse } from '../nitro-query/createNitroQuery';
import { BadgeRarityKey, fetchBadgeLeaderboard } from './BadgeLeaderboardApi';
import { base64ToBytes, CUSTOM_BADGE_HEIGHT, CUSTOM_BADGE_WIDTH } from './CustomBadgeApi';

export type BadgeAdminFilter = '' | 'manual' | 'owned';
export type BadgeAdminEntry = IBadgeAdminEntry;
export type BadgeAdminPage = IBadgeAdminPage;
export type BadgeAdminError = Error & { code?: string };

export const BADGE_ADMIN_PERMISSION = 'acc_badges_manage';
export const BADGE_ADMIN_RARITIES: BadgeRarityKey[] = ['common', 'rare', 'epic', 'legendary', 'mythical', 'unique'];
export const BADGE_ADMIN_MAX_CODE_LENGTH = 32;

/* users_badges.badge_code is a VARCHAR(32); the plugin refuses anything else. */
export const isValidBadgeCode = (code: string): boolean => /^[A-Za-z0-9_]{1,32}$/.test(code);

export const badgeCodeFromFileName = (fileName: string): string =>
    fileName
        .replace(/\.[^.]*$/, '')
        .replace(/[^A-Za-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, BADGE_ADMIN_MAX_CODE_LENGTH);

const codedError = (code: string, message: string): BadgeAdminError => {
    const error: BadgeAdminError = new Error(message);

    error.code = code || undefined;

    return error;
};

export const fetchBadgeAdminPage = (query: string, filter: BadgeAdminFilter, page: number): Promise<BadgeAdminPage> =>
    awaitNitroResponse<BadgeAdminPageEvent, BadgeAdminPage>({
        request: () => new BadgeAdminRequestComposer(query, filter, page),
        parser: BadgeAdminPageEvent,
        /* The plugin echoes the trimmed query and the filter, and clamps the page to the last one: a late reply to an older request is skipped. */
        accept: (event) => {
            const data = event.getParser().data;

            return data.query === query.trim() && data.filter === filter && data.page === Math.min(Math.max(page, 0), data.pages - 1);
        },
        select: (event) => event.getParser().data
    });

const awaitResult = (action: number, request: () => BadgeAdminSetRarityComposer | BadgeAdminUploadComposer) =>
    awaitNitroResponse<BadgeAdminResultEvent, { badgeCode: string; manualRarity: BadgeRarityKey | '' }>({
        request,
        parser: BadgeAdminResultEvent,
        accept: (event) => event.getParser().action === action,
        select: (event) => {
            const parser = event.getParser();

            if (!parser.success) throw codedError(parser.errorCode, parser.errorMessage || 'Request failed.');

            return { badgeCode: parser.badgeCode, manualRarity: parser.manualRarity };
        }
    });

/* An empty rarity hands the badge back to its owner count. */
export const setBadgeRarity = async (badgeCode: string, rarity: BadgeRarityKey | ''): Promise<BadgeRarityKey | ''> => {
    const result = await awaitResult(BADGE_ADMIN_ACTION_RARITY, () => new BadgeAdminSetRarityComposer(badgeCode, rarity));

    /* Every other badge of the client reads its rarity from the cached leaderboard. */
    fetchBadgeLeaderboard(true).catch(() => null);

    return result.manualRarity;
};

export const uploadBadge = async (badgeCode: string, png: Uint8Array): Promise<string> =>
    (await awaitResult(BADGE_ADMIN_ACTION_UPLOAD, () => new BadgeAdminUploadComposer(badgeCode, png))).badgeCode;

/* The plugin takes a 40x40 PNG only: a smaller PNG or GIF is centred on a transparent 40x40 canvas. */
export const readBadgeImage = (file: Blob): Promise<{ png: Uint8Array; preview: string }> =>
    new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const image = new Image();

        const fail = (code: string) => {
            URL.revokeObjectURL(url);
            reject(codedError(code, code));
        };

        image.onerror = () => fail('invalid_image');
        image.onload = () => {
            const { naturalWidth: width, naturalHeight: height } = image;

            if (!width || !height || width > CUSTOM_BADGE_WIDTH || height > CUSTOM_BADGE_HEIGHT) return fail('wrong_dimensions');

            const canvas = document.createElement('canvas');

            canvas.width = CUSTOM_BADGE_WIDTH;
            canvas.height = CUSTOM_BADGE_HEIGHT;

            const context = canvas.getContext('2d');

            if (!context) return fail('invalid_image');

            context.imageSmoothingEnabled = false;
            context.drawImage(image, Math.floor((CUSTOM_BADGE_WIDTH - width) / 2), Math.floor((CUSTOM_BADGE_HEIGHT - height) / 2));

            const preview = canvas.toDataURL('image/png');

            URL.revokeObjectURL(url);
            resolve({ png: base64ToBytes(preview), preview });
        };
        image.src = url;
    });
