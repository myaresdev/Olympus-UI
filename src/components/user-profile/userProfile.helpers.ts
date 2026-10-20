import { LocalizeText } from '../../api';

/* Labels the hotel texts may not carry yet: the key wins when the server has
   it, otherwise the fallback, so a missing key never shows as raw text. */
export const profileText = (key: string, fallback: string, parameters: string[] = null, replacements: string[] = null) => {
    const text = LocalizeText(key, parameters, replacements);

    return text && text !== key ? text : fallback;
};

/* The text keys read "Created: %date%"; the chips show the date on their own line. */
export const stripPlaceholders = (text: string) => text.replace(/%\w+%/g, '').replace(/\s*:\s*$/, '').trim();
