import { describe, expect, it, vi } from 'vitest';

vi.mock('@olympus/renderer', () => ({ RoomObjectCategory: { UNIT: 100 }, RoomObjectType: {} }));
vi.mock('../../../../api', () => ({}));
vi.mock('./ContextMenuCaretView', () => ({ ContextMenuCaretView: () => null }));

import { settleHeadX } from './ContextMenuView';

describe('settleHeadX', () => {
    it('takes the first value, ignores a 1px wobble and follows a real shift', () => {
        expect(settleHeadX(null, 3)).toBe(3);
        expect(settleHeadX(3, 4)).toBe(3);
        expect(settleHeadX(3, 2)).toBe(3);
        expect(settleHeadX(3, 5)).toBe(5);
        expect(settleHeadX(3, -4)).toBe(-4);
    });
});
