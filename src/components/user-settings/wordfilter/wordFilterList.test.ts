import { describe, expect, it } from 'vitest';
import { applyWordFilterModifyResult, canAddWordFilterWord, mergeWordFilterList, WORD_FILTER_RESULT_ADDED, WORD_FILTER_RESULT_REMOVED } from './wordFilterList';

describe('wordFilterList', () => {
    it('merges the server list without duplicating words that differ only by case', () => {
        expect(mergeWordFilterList(['Pippo'], ['pippo', 'pluto'])).toEqual(['Pippo', 'pluto']);
    });

    it('applies add and remove results and ignores a failed one', () => {
        expect(applyWordFilterModifyResult([], WORD_FILTER_RESULT_ADDED, 'pippo')).toEqual(['pippo']);
        expect(applyWordFilterModifyResult(['pippo'], WORD_FILTER_RESULT_ADDED, 'PIPPO')).toEqual(['pippo']);
        expect(applyWordFilterModifyResult(['pippo', 'pluto'], WORD_FILTER_RESULT_REMOVED, 'Pippo')).toEqual(['pluto']);
        expect(applyWordFilterModifyResult(['pippo'], 0, 'pluto')).toEqual(['pippo']);
    });

    it('only allows adding a non-empty word that is not listed yet', () => {
        expect(canAddWordFilterWord('  ', [])).toBe(false);
        expect(canAddWordFilterWord(' pippo ', ['Pippo'])).toBe(false);
        expect(canAddWordFilterWord('pluto', ['pippo'])).toBe(true);
    });
});
