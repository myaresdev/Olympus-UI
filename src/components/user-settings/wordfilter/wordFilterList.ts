/**
 * Pure list logic of the personal word filter window: the client only mirrors what the server
 * confirms (CustomFilterResult / ModifyCustomFilterResult), it never masks chat itself: the
 * emulator masks room chat per recipient.
 */

export const WORD_FILTER_RESULT_ADDED = 1;
export const WORD_FILTER_RESULT_REMOVED = 3;

/** Mirrors olympus_user_wordfilter.word VARCHAR(64). */
export const WORD_FILTER_MAX_WORD_LENGTH = 64;

/** What the user typed, as the server will store it (trimmed, case-insensitive). */
export const normalizeWordFilterInput = (input: string): string => (input ?? '').trim();

const sameWord = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** CustomFilterResult: every word not yet listed is appended, order preserved. */
export const mergeWordFilterList = (current: readonly string[], incoming: readonly string[]): string[] => {
    const next = [...current];

    for (const word of incoming) {
        if (!next.some((listed) => sameWord(listed, word))) next.push(word);
    }

    return next;
};

/** ModifyCustomFilterResult: 1 appends the word, 3 drops it, anything else leaves the list as is. */
export const applyWordFilterModifyResult = (current: readonly string[], result: number, word: string): string[] => {
    if (result === WORD_FILTER_RESULT_ADDED) {
        return current.some((listed) => sameWord(listed, word)) ? [...current] : [...current, word];
    }

    if (result === WORD_FILTER_RESULT_REMOVED) {
        return current.filter((listed) => !sameWord(listed, word));
    }

    return [...current];
};

/** The Add button only sends a non-empty word that is not already listed. */
export const canAddWordFilterWord = (input: string, words: readonly string[]): boolean => {
    const word = normalizeWordFilterInput(input);

    return word.length > 0 && !words.some((listed) => sameWord(listed, word));
};
