import { AddLinkEventTracker } from '@olympus/renderer';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BadgeCreatorView } from './BadgeCreatorView';

const shared = vi.hoisted(() => ({ fetchBadges: vi.fn() }));

vi.mock('../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string, parameters: string[] = null, replacements: string[] = null) =>
        (parameters ?? []).reduce((text, name, index) => text.replace(`%${name}%`, replacements[index]), fallback)
}));

vi.mock('../../api/badges', () => ({
    fetchCustomBadges: shared.fetchBadges,
    ensureCustomBadgeTexts: vi.fn(),
    refreshCustomBadgeTexts: vi.fn(),
    setCustomBadgeText: vi.fn(),
    createCustomBadge: vi.fn(),
    updateCustomBadge: vi.fn(),
    deleteCustomBadge: vi.fn()
}));

vi.mock('../../hooks', () => ({ useNotification: () => ({ showConfirm: vi.fn() }), useDevicePixelRatio: () => 1 }));

vi.mock('../../common', () => ({
    NitroCardView: ({ children, uniqueKey }: { children: ReactNode; uniqueKey: string }) => <div data-testid={`window-${uniqueKey}`}>{children}</div>,
    NitroCardContentView: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    NitroCardHeaderView: ({ headerText }: { headerText: string }) => <div>{headerText}</div>
}));

const listOf = (name: string) => ({
    badges: [{ badgeId: name, badgeCode: name, name, description: '', dateCreated: 0, dateEdit: 0, url: `${name}.png` }],
    max: 5,
    badgeWidth: 40,
    badgeHeight: 40,
    maxBadgeSizeBytes: 40960
});

const pendingList = () => {
    let resolve: (list: ReturnType<typeof listOf>) => void;
    let reject: (reason: Error) => void;
    const promise = new Promise<ReturnType<typeof listOf>>((res, rej) => {
        resolve = res;
        reject = rej;
    });

    shared.fetchBadges.mockReturnValueOnce(promise);

    return { resolve, reject };
};

const link = async (action: string) => {
    const calls = vi.mocked(AddLinkEventTracker).mock.calls;

    await act(async () => calls[calls.length - 1][0].linkReceived(`badge-creator/${action}`));
};

describe('BadgeCreatorView', () => {
    beforeEach(() => {
        shared.fetchBadges.mockReset();
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('lists the badges once the answer is in', async () => {
        const list = pendingList();

        render(<BadgeCreatorView />);
        await link('show');

        expect(screen.getByText('Caricamento…')).toBeInTheDocument();

        await act(async () => list.resolve(listOf('Corona')));

        expect(screen.getByText('Corona')).toBeInTheDocument();
        expect(screen.getByText('I tuoi distintivi (1/5)')).toBeInTheDocument();
    });

    it('drops the list asked before the window was closed and shows the one asked on reopening', async () => {
        const stale = pendingList();
        const current = pendingList();

        render(<BadgeCreatorView />);
        await link('show');
        await link('hide');
        await link('show');

        expect(shared.fetchBadges).toHaveBeenCalledTimes(2);

        await act(async () => stale.resolve(listOf('Vecchio')));

        expect(screen.queryByText('Vecchio')).toBeNull();
        expect(screen.getByText('Caricamento…')).toBeInTheDocument();

        await act(async () => current.resolve(listOf('Nuovo')));

        expect(screen.getByText('Nuovo')).toBeInTheDocument();
        expect(screen.queryByText('Vecchio')).toBeNull();
    });

    it('keeps quiet about a failure of the list asked before the window was closed', async () => {
        const stale = pendingList();

        render(<BadgeCreatorView />);
        await link('show');
        await link('hide');
        await act(async () => stale.reject(new Error('timeout')));

        pendingList();
        await link('show');

        expect(screen.queryByText('Impossibile caricare i distintivi.')).toBeNull();
        expect(screen.getByText('Caricamento…')).toBeInTheDocument();
    });
});
