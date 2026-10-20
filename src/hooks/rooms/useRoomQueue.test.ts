import { describe, expect, it, vi } from 'vitest';

vi.mock('../../api', () => ({
    SendMessageComposer: vi.fn()
}));

import { queuePosition } from './useRoomQueue';

const parserWith = (club: number, normal: number) => ({
    getQueueSet: () => ({ getQueueSize: (type: string) => (type === 'c' ? club : normal) }) as never
});

describe('queuePosition', () => {
    it('counts both lanes ahead of us, one-based', () => {
        expect(queuePosition(parserWith(2, 3))).toBe(6);
        expect(queuePosition(parserWith(0, 0))).toBe(1);
    });

    it('is zero without a visitor set', () => {
        expect(queuePosition({ getQueueSet: () => null } as never)).toBe(0);
    });
});
