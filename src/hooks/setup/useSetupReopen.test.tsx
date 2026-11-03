/* @vitest-environment jsdom */

import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSetupState } from '../../api/setup';
import { canReopenSetup, resetSetupMinRankCache, useSetupReopen } from './useSetupReopen';

vi.mock('../../api/setup', () => ({ getSetupState: vi.fn() }));

let rankId = 0;

vi.mock('../session', () => ({ useUserRank: () => ({ id: rankId, name: '', level: 0, badge: '', prefix: '', prefixColor: '' }) }));

const stateWith = (minRank: number, completed = true) => ({ completed, auth: { required: true, 'min.rank': minRank, account: null } }) as any;

describe('canReopenSetup', () => {
    it('mirrors the plugin rule: users.rank at or above the minimum', () => {
        expect(canReopenSetup(7, 7)).toBe(true);
        expect(canReopenSetup(9, 7)).toBe(true);
        expect(canReopenSetup(6, 7)).toBe(false);
        expect(canReopenSetup(0, 0)).toBe(false);
        expect(canReopenSetup(7, null)).toBe(false);
    });
});

describe('useSetupReopen', () => {
    beforeEach(() => {
        resetSetupMinRankCache();
        rankId = 0;
        vi.mocked(getSetupState).mockReset();
    });

    afterEach(() => cleanup());

    it('asks the plugin for the minimum rank only once the settings window is visible', async () => {
        rankId = 7;
        vi.mocked(getSetupState).mockResolvedValue(stateWith(7));

        const { result, rerender } = renderHook(({ enabled }: { enabled: boolean }) => useSetupReopen(enabled), { initialProps: { enabled: false } });

        expect(result.current).toBe(false);
        expect(getSetupState).not.toHaveBeenCalled();

        rerender({ enabled: true });

        await waitFor(() => expect(result.current).toBe(true));
        expect(getSetupState).toHaveBeenCalledTimes(1);
    });

    it('hides the pill below the minimum rank and when the plugin does not answer', async () => {
        rankId = 6;
        vi.mocked(getSetupState).mockResolvedValue(stateWith(7));

        const low = renderHook(() => useSetupReopen(true));

        await waitFor(() => expect(getSetupState).toHaveBeenCalledTimes(1));
        expect(low.result.current).toBe(false);
        low.unmount();

        resetSetupMinRankCache();
        rankId = 9;
        vi.mocked(getSetupState).mockRejectedValue(new Error('http_404'));

        const offline = renderHook(() => useSetupReopen(true));

        await waitFor(() => expect(getSetupState).toHaveBeenCalledTimes(2));
        expect(offline.result.current).toBe(false);
    });

    it('reuses the answer for the next settings window', async () => {
        rankId = 8;
        vi.mocked(getSetupState).mockResolvedValue(stateWith(7));

        const first = renderHook(() => useSetupReopen(true));

        await waitFor(() => expect(first.result.current).toBe(true));
        first.unmount();

        const second = renderHook(() => useSetupReopen(true));

        expect(second.result.current).toBe(true);
        expect(getSetupState).toHaveBeenCalledTimes(1);
    });
});
