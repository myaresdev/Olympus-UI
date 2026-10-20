import { AvatarEditorFigureCategory, AvatarFigurePartType } from '@olympus/renderer';
import { LocalizeText } from '../../api';

export const AVATAR_EDITOR_FAVOURITES_PAGE = 'favourites';
export const AVATAR_EDITOR_HOT_LOOKS_PAGE = 'hotlooks';

// The external texts stop at the AIR tabs: the Polaris-only categories and the
// two pages this editor adds fall back to a fixed label.
const FALLBACK_LABELS: Record<string, string> = {
    [AvatarEditorFigureCategory.GENERIC]: 'Faccia & Corpo',
    [AvatarEditorFigureCategory.MISC]: 'Vari',
    [AvatarEditorFigureCategory.PETS]: 'Pet',
    [AvatarEditorFigureCategory.NFT]: 'NFT',
    [AVATAR_EDITOR_FAVOURITES_PAGE]: 'Preferiti',
    [AVATAR_EDITOR_HOT_LOOKS_PAGE]: 'Hot looks',
    [AvatarFigurePartType.MISC]: 'Vari',
    [AvatarFigurePartType.PET]: 'Pet'
};

const TEXT_KEYS: Record<string, string> = {
    [AvatarEditorFigureCategory.GENERIC]: 'avatareditor.category.hd',
    [AVATAR_EDITOR_HOT_LOOKS_PAGE]: 'avatareditor.hotlooks'
};

// The localization manager hands the key back when a text is missing.
export const AvatarEditorText = (key: string, fallback: string): string => {
    const text = LocalizeText(key);

    return text && text !== key ? text : fallback;
};

export const GetAvatarEditorLabel = (key: string): string => AvatarEditorText(TEXT_KEYS[key] ?? `avatareditor.category.${key}`, FALLBACK_LABELS[key] ?? key);
