import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BattlePassContentView, battlePassClaimableLevels, battlePassDaysLeft, battlePassLevel, battlePassNextTier } from './BattlePassContentView';

vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();

    return {
        ...actual,
        localizeWithFallback: (_key: string, fallback: string, parameters: string[] = null, replacements: string[] = null) =>
            (parameters ?? []).reduce((text, name, index) => text.replace(`%${name}%`, replacements[index]), fallback)
    };
});

vi.mock('../../common', () => ({
    LayoutCurrencyIcon: ({ type }: { type: number }) => <i data-testid="currency" data-type={type} />,
    LayoutBadgeImageView: ({ badgeCode }: { badgeCode: string }) => <i data-testid="badge" data-code={badgeCode} />
}));

const tier = (
    level: number,
    rewardType: string,
    amount: number,
    extra: Partial<{ claimable: boolean; claimed: boolean; data: string; pointsType: number }> = {}
) => ({
    level,
    xpRequired: level * 400,
    rewardType,
    amount,
    pointsType: 0,
    data: '',
    claimable: false,
    claimed: false,
    ...extra
});

const now = 1_700_000_000_000;

const state = {
    active: true,
    seasonId: 1,
    name: 'Stagione 1',
    endsAt: Math.floor(now / 1000) + 12 * 86400 + 60,
    xp: 1300,
    loginDays: 10,
    onlineMinutes: 300,
    xpPerLogin: 100,
    xpPerHour: 60,
    tiers: [
        tier(1, 'credits', 100, { claimed: true }),
        tier(2, 'pixels', 500, { claimable: true }),
        tier(3, 'points', 6, { claimable: true, pointsType: 5 }),
        tier(4, 'credits', 400),
        tier(10, 'badge', 1, { data: 'ACH_AllTimeHotelPresence10' })
    ]
};

describe('BattlePass helpers', () => {
    it('derives the level from the highest tier reached and the next one to unlock', () => {
        expect(battlePassLevel(state)).toBe(3);
        expect(battlePassNextTier(state)?.level).toBe(4);
        expect(battlePassNextTier({ ...state, xp: 99_999 })).toBeNull();
        expect(battlePassLevel({ ...state, xp: 0 })).toBe(0);
    });

    it('lists only the tiers ready to claim and rounds the days left up', () => {
        expect(battlePassClaimableLevels(state)).toEqual([2, 3]);
        expect(battlePassDaysLeft(state, now)).toBe(13);
        expect(battlePassDaysLeft({ ...state, endsAt: 0 }, now)).toBe(0);
    });
});

describe('BattlePassContentView', () => {
    afterEach(cleanup);

    it('shows the placeholder states before data and without a season', () => {
        const { rerender } = render(<BattlePassContentView state={null} onClaim={vi.fn()} onClaimAll={vi.fn()} />);
        expect(screen.getByText('Caricamento...')).toBeInTheDocument();

        rerender(<BattlePassContentView state={{ ...state, active: false }} onClaim={vi.fn()} onClaimAll={vi.fn()} />);
        expect(screen.getByText('Nessuna stagione attiva al momento.')).toBeInTheDocument();
    });

    it('renders the season, level, XP sources and one card per tier with its state', () => {
        const { container } = render(<BattlePassContentView state={state} onClaim={vi.fn()} onClaimAll={vi.fn()} />);

        expect(screen.getByText('Stagione 1')).toBeInTheDocument();
        expect(screen.getByTestId('battlepass-level').textContent).toBe('3');
        expect(screen.getByText('+1.000 XP')).toBeInTheDocument();
        expect(screen.getByText('+300 XP')).toBeInTheDocument();
        expect(screen.getByText('5 h 0 min')).toBeInTheDocument();
        expect(screen.getByText('+100 XP a ogni accesso giornaliero · +60 XP per ogni ora online')).toBeInTheDocument();

        // 1300 XP sits between tier 3 (1200) and tier 4 (1600): a quarter of the way.
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25');
        expect(screen.getByText('300 XP al livello 4')).toBeInTheDocument();

        const cards = container.querySelectorAll('.battlepass-tier');
        expect(cards).toHaveLength(5);
        expect(cards[0].className).toContain('is-claimed');
        expect(cards[1].className).toContain('is-claimable');
        expect(cards[2].className).toContain('is-claimable');
        expect(cards[3].className).toContain('is-locked');
        expect(cards[4].className).toContain('is-locked');

        expect(cards[0].querySelector('[data-testid="currency"]')?.getAttribute('data-type')).toBe('-1');
        expect(cards[1].querySelector('[data-testid="currency"]')?.getAttribute('data-type')).toBe('0');
        expect(cards[2].querySelector('[data-testid="currency"]')?.getAttribute('data-type')).toBe('5');
        expect(cards[4].querySelector('[data-testid="badge"]')?.getAttribute('data-code')).toBe('ACH_AllTimeHotelPresence10');
        expect(cards[3].textContent).toContain('1.600 XP');
    });

    it('claims one tier or every claimable one', () => {
        const onClaim = vi.fn();
        const onClaimAll = vi.fn();
        render(<BattlePassContentView state={state} onClaim={onClaim} onClaimAll={onClaimAll} />);

        const claimButtons = screen.getAllByRole('button', { name: 'Riscatta' });
        expect(claimButtons).toHaveLength(2);
        fireEvent.click(claimButtons[1]);
        expect(onClaim).toHaveBeenCalledWith(3);

        fireEvent.click(screen.getByRole('button', { name: 'Riscatta tutti (2)' }));
        expect(onClaimAll).toHaveBeenCalledTimes(1);
    });

    it('disables the claim-all button when nothing is ready', () => {
        const idle = { ...state, tiers: state.tiers.map((entry) => ({ ...entry, claimable: false })) };
        render(<BattlePassContentView state={idle} onClaim={vi.fn()} onClaimAll={vi.fn()} />);

        const button = screen.getByRole('button', { name: 'Riscatta tutti' }) as HTMLButtonElement;
        expect(button.disabled).toBe(true);
    });
});
