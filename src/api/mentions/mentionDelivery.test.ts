import { describe, expect, it } from 'vitest';
import { isMentionSaidHere } from './mentionDelivery';

describe('isMentionSaidHere', () => {
    it('is true only when the mention room is the one the client is in', () => {
        expect(isMentionSaidHere(57, 57)).toBe(true);
        expect(isMentionSaidHere(57, 58)).toBe(false);
    });

    it('is false outside any room', () => {
        expect(isMentionSaidHere(57, -1)).toBe(false);
        expect(isMentionSaidHere(0, 0)).toBe(false);
    });
});
