import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    BATTLE_PASS_PAGE_SIZE,
    BattlePassContentView,
    battlePassClaimableTiers,
    battlePassColumns,
    battlePassDaysLeft,
    battlePassFurniReward,
    battlePassLevel,
    battlePassNextTier,
    battlePassRailFill,
    battlePassStartPage
} from './BattlePassContentView';
import { battlePassTaskDone, battlePassTaskLevelIndex } from './BattlePassTasksView';

vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();

    return {
        ...actual,
        localizeWithFallback: (_key: string, fallback: string, parameters: string[] = null, replacements: string[] = null) =>
            (parameters ?? []).reduce((text, name, index) => text.replace(`%${name}%`, replacements[index]), fallback)
    };
});

// Furni data as the hotel serves it: one floor item and one wall item, anything else is unknown.
vi.mock('@olympus/renderer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@olympus/renderer')>()),
    GetSessionDataManager: () => ({
        getFloorItemDataByName: (name: string) => (name === 'throne' ? { id: 230, name: 'Trono' } : null),
        getWallItemDataByName: (name: string) => (name === 'poster' ? { id: 4001, name: 'Poster' } : null)
    }),
    GetRoomEngine: () => ({
        getFurnitureFloorIconUrl: (id: number) => `floor/${id}.png`,
        getFurnitureWallIconUrl: (id: number) => `wall/${id}.png`
    })
}));

vi.mock('../../common', () => ({
    LayoutCurrencyIcon: ({ type }: { type: number }) => <i data-testid="currency" data-type={type} />,
    LayoutBadgeImageView: ({ badgeCode }: { badgeCode: string }) => <i data-testid="badge" data-code={badgeCode} />,
    LayoutAvatarImageView: ({ figure }: { figure: string }) => <i data-testid="avatar" data-figure={figure} />
}));

const tier = (
    level: number,
    rewardType: string,
    amount: number,
    extra: Partial<{ premium: boolean; claimable: boolean; claimed: boolean; data: string; pointsType: number }> = {}
) => ({
    level,
    premium: false,
    xpRequired: level * 400,
    rewardType,
    amount,
    pointsType: 0,
    data: '',
    claimable: false,
    claimed: false,
    ...extra
});

const task = (id: number, type: string, progress: number, levels: [number, number][]) => ({
    id,
    type,
    title: `Compito ${id}`,
    description: `Descrizione ${id}`,
    progress,
    levels: levels.map(([goal, points]) => ({ goal, points }))
});

const now = 1_700_000_000_000;

const state = {
    active: true,
    seasonId: 1,
    name: 'Stagione 1',
    description: 'Raccogli XP e sblocca i premi.',
    endsAt: Math.floor(now / 1000) + 12 * 86400 + 60,
    xp: 1300,
    loginDays: 10,
    onlineMinutes: 300,
    xpPerLogin: 100,
    xpPerHour: 60,
    premium: false,
    tiers: [
        tier(1, 'credits', 100, { claimed: true }),
        tier(2, 'pixels', 500, { claimable: true }),
        tier(3, 'points', 10, { claimable: true, pointsType: 5 }),
        tier(4, 'furni', 1, { data: 'throne' }),
        tier(5, 'badge', 1, { data: 'ACH_AllTimeHotelPresence10' }),
        tier(6, 'credits', 600),
        tier(1, 'points', 5, { premium: true, pointsType: 5 }),
        tier(6, 'credits', 900, { premium: true })
    ],
    tasks: [task(1, 'visit_rooms', 3, [[5, 50], [20, 100]]), task(2, 'chat', 40, [[10, 50], [40, 100]]), task(3, 'purchase', 0, [[1, 50]])]
};

const noop = { onClaim: vi.fn(), onClaimAll: vi.fn(), onLink: vi.fn() };

describe('BattlePass helpers', () => {
    it('derives the level from the highest tier reached and the next one to unlock', () => {
        expect(battlePassLevel(state)).toBe(3);
        expect(battlePassNextTier(state)?.level).toBe(4);
        expect(battlePassNextTier({ ...state, xp: 99_999 })).toBeNull();
        // Both tracks share the list: the premium reward of level 1 comes after level 6 and must not be read as the next one.
        expect(battlePassNextTier({ ...state, xp: 0 })?.xpRequired).toBe(400);
        expect(battlePassLevel({ ...state, xp: 0 })).toBe(0);
    });

    it('lists only the tiers ready to claim, with their track, and rounds the days left up', () => {
        expect(battlePassClaimableTiers(state).map((entry) => [entry.level, entry.premium])).toEqual([
            [2, false],
            [3, false]
        ]);
        expect(battlePassDaysLeft(state, now)).toBe(13);
        expect(battlePassDaysLeft({ ...state, endsAt: 0 }, now)).toBe(0);
    });

    it('pairs the free and the premium reward of a level in one column', () => {
        const columns = battlePassColumns(state.tiers);

        expect(columns.map((column) => column.level)).toEqual([1, 2, 3, 4, 5, 6]);
        expect(columns[0].free?.rewardType).toBe('credits');
        expect(columns[0].premium?.rewardType).toBe('points');
        expect(columns[1].premium).toBeNull();
        expect(columns[5].xpRequired).toBe(2400);
        // A level with only a premium reward still gets its node on the rail.
        expect(battlePassColumns([tier(2, 'credits', 10, { premium: true })])).toEqual([
            { level: 2, xpRequired: 800, free: null, premium: expect.objectContaining({ premium: true }) }
        ]);
    });

    it('fills the rail up to the XP reached, node in the middle of its column', () => {
        const columns = battlePassColumns(state.tiers);

        // 1300 XP: a quarter of the way from level 3 (1200) to level 4 (1600).
        expect(battlePassRailFill(columns, 1300, 0)).toBe(100);
        expect(battlePassRailFill(columns, 1300, 2)).toBe(75);
        expect(battlePassRailFill(columns, 1300, 3)).toBe(0);
        expect(battlePassRailFill(columns, 1500, 2)).toBe(100);
        expect(battlePassRailFill(columns, 1500, 3)).toBe(25);
        expect(battlePassRailFill(columns, 0, 0)).toBe(0);
        expect(battlePassRailFill(columns, 9999, 5)).toBe(100);
    });

    it('opens the track on the first reward to claim, else on the next level to reach', () => {
        const columns = battlePassColumns(state.tiers);
        const idle = battlePassColumns(state.tiers.map((entry) => ({ ...entry, claimable: false })));

        expect(BATTLE_PASS_PAGE_SIZE).toBe(5);
        expect(battlePassStartPage(columns, 2100)).toBe(0);
        expect(battlePassStartPage(idle, 1300)).toBe(0);
        expect(battlePassStartPage(idle, 2100)).toBe(1);
        expect(battlePassStartPage(idle, 9999)).toBe(1);
        expect(battlePassStartPage([], 0)).toBe(0);
    });

    it('turns the items_base name of a furni reward into its icon and name, floor before wall', () => {
        expect(battlePassFurniReward('throne')).toEqual({ iconUrl: 'floor/230.png', name: 'Trono' });
        expect(battlePassFurniReward('poster')).toEqual({ iconUrl: 'wall/4001.png', name: 'Poster' });
        expect(battlePassFurniReward('missing')).toBeNull();
    });

    it('reads a task as done at its last goal and points at the level being worked on', () => {
        expect(state.tasks.map(battlePassTaskDone)).toEqual([false, true, false]);
        expect(state.tasks.map(battlePassTaskLevelIndex)).toEqual([0, 1, 0]);
        expect(battlePassTaskLevelIndex({ ...state.tasks[0], progress: 7 })).toBe(1);
        expect(battlePassTaskDone({ ...state.tasks[0], levels: [] })).toBe(false);
    });
});

describe('BattlePassContentView', () => {
    afterEach(cleanup);

    it('shows the placeholder states before data and without a season', () => {
        const { rerender } = render(<BattlePassContentView state={null} {...noop} />);
        expect(screen.getByText('Caricamento…')).toBeInTheDocument();

        rerender(<BattlePassContentView state={{ ...state, active: false }} {...noop} />);
        expect(screen.getByText('Nessuna stagione attiva al momento.')).toBeInTheDocument();
    });

    it('renders the season card with the avatar, the level and the XP sources', () => {
        render(<BattlePassContentView state={state} figure="hd-180-1" {...noop} />);

        expect(screen.getByText('Stagione 1')).toBeInTheDocument();
        expect(screen.getByText('Raccogli XP e sblocca i premi.')).toBeInTheDocument();
        expect(screen.getByTestId('avatar').getAttribute('data-figure')).toBe('hd-180-1');
        expect(screen.getByTestId('battlepass-level').textContent).toBe('3');
        expect(screen.getByText('1 / 8 premi riscattati')).toBeInTheDocument();
        expect(screen.getByText('+1.000 XP')).toBeInTheDocument();
        expect(screen.getByText('+300 XP')).toBeInTheDocument();
        expect(screen.getByText('5 h 0 min')).toBeInTheDocument();
        expect(screen.getByText('+100 XP a ogni accesso giornaliero · +60 XP per ogni ora online')).toBeInTheDocument();

        // 1300 XP sits between tier 3 (1200) and tier 4 (1600): a quarter of the way.
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25');
        expect(screen.getByText('300 XP al livello 4')).toBeInTheDocument();
    });

    it('lays the rewards on two rows either side of the rail, five levels at a time', () => {
        const { container } = render(<BattlePassContentView state={state} {...noop} />);
        const track = screen.getByTestId('battlepass-track');

        expect(within(track).getByText('Gratis')).toBeInTheDocument();
        expect(within(track).getByText('Premium')).toBeInTheDocument();

        const columns = [...container.querySelectorAll('.battlepass-column')];
        expect(columns.map((column) => column.getAttribute('data-level'))).toEqual(['1', '2', '3', '4', '5']);
        expect(container.querySelectorAll('.battlepass-node.is-reached')).toHaveLength(3);
        // The XP scale runs under the track, one value per level.
        expect(columns.map((column) => column.querySelector('.battlepass-column__xp')?.textContent)).toEqual([
            '400 XP',
            '800 XP',
            '1.200 XP',
            '1.600 XP',
            '2.000 XP'
        ]);

        const tiles = (index: number) => [...columns[index].querySelectorAll('.battlepass-tier')].map((tile) => tile.className);
        expect(tiles(0)).toEqual(['battlepass-tier is-claimed', 'battlepass-tier is-locked is-premium']);
        expect(tiles(1)).toEqual(['battlepass-tier is-claimable', 'battlepass-tier is-empty']);
        expect(tiles(3)).toEqual(['battlepass-tier is-locked', 'battlepass-tier is-empty']);
        // Level 1 is reached, but its premium reward stays shut without the premium pass.
        expect(within(columns[0].querySelectorAll<HTMLElement>('.battlepass-tier')[1]).getByLabelText('Solo Premium')).toHaveClass('is-lock');
        expect(within(columns[0].querySelectorAll<HTMLElement>('.battlepass-tier')[0]).getByLabelText('Riscattato')).toHaveClass('is-claimed');
        // The free track has no lock: a reward not reached yet is only dimmed.
        expect(columns[3].querySelector('.battlepass-tier__mark')).toBeNull();

        expect(columns[0].querySelector('[data-testid="currency"]')?.getAttribute('data-type')).toBe('-1');
        expect(columns[1].querySelector('[data-testid="currency"]')?.getAttribute('data-type')).toBe('0');
        expect(columns[2].querySelector('[data-testid="currency"]')?.getAttribute('data-type')).toBe('5');
        expect(columns[4].querySelector('[data-testid="badge"]')?.getAttribute('data-code')).toBe('ACH_AllTimeHotelPresence10');
        // A furni shows its own icon and is named in the tooltip with the XP it takes.
        expect(columns[3].querySelector('.battlepass-tier__furni')?.getAttribute('src')).toBe('floor/230.png');
        expect(columns[3].querySelector('.battlepass-tier')?.getAttribute('title')).toBe('Trono · 1.600 XP');
        expect(columns[4].querySelector('.battlepass-tier')?.getAttribute('title')).toBe('Badge · 2.000 XP');
        expect(columns[0].querySelector('.battlepass-tier')?.getAttribute('title')).toBe('400 XP');

        const previous = screen.getByRole('button', { name: 'Premi precedenti' }) as HTMLButtonElement;
        const next = screen.getByRole('button', { name: 'Premi successivi' }) as HTMLButtonElement;
        expect(previous.disabled).toBe(true);

        fireEvent.click(next);
        expect([...container.querySelectorAll('.battlepass-column')].map((column) => column.getAttribute('data-level'))).toEqual(['6']);
        expect(next.disabled).toBe(true);
        expect(previous.disabled).toBe(false);
    });

    it('falls back to the gift for a furni the hotel does not know and counts the copies', () => {
        const tiers = [tier(1, 'furni', 3, { data: 'missing' }), tier(2, 'furni', 2, { data: 'poster' }), tier(3, 'furni', 1, { data: 'throne' })];
        const { container } = render(<BattlePassContentView state={{ ...state, tiers }} {...noop} />);
        const tiles = [...container.querySelectorAll('.battlepass-tier')];

        expect(tiles[0].querySelector('.battlepass-tier__furni')).toBeNull();
        expect(tiles[0].querySelector('.battlepass-tier__gift')).not.toBeNull();
        expect(tiles[0].getAttribute('title')).toBe('Furni · 400 XP');
        expect(tiles[0].querySelector('.battlepass-tier__count')?.textContent).toBe('×3');
        expect(tiles[1].querySelector('.battlepass-tier__furni')?.getAttribute('src')).toBe('wall/4001.png');
        expect(tiles[1].querySelector('.battlepass-tier__count')?.textContent).toBe('×2');
        expect(tiles[2].querySelector('.battlepass-tier__count')).toBeNull();
    });

    it('drops the premium row when the season has no premium reward', () => {
        const free = { ...state, tiers: state.tiers.filter((entry) => !entry.premium) };
        const { container } = render(<BattlePassContentView state={free} {...noop} />);

        expect(screen.queryByText('Premium')).toBeNull();
        expect(container.querySelector('.battlepass-premium')).toBeNull();
        expect(container.querySelectorAll('.battlepass-column .battlepass-tier')).toHaveLength(5);
    });

    it('claims one reward of either track or every claimable one', () => {
        const onClaim = vi.fn();
        const onClaimAll = vi.fn();
        const premium = { ...state, premium: true, tiers: state.tiers.map((entry) => (entry.premium && entry.level === 1 ? { ...entry, claimable: true } : entry)) };
        render(<BattlePassContentView state={premium} onClaim={onClaim} onClaimAll={onClaimAll} onLink={vi.fn()} />);

        const claimButtons = screen.getAllByRole('button', { name: 'Riscatta' });
        expect(claimButtons).toHaveLength(3);
        fireEvent.click(claimButtons[0]);
        expect(onClaim).toHaveBeenLastCalledWith(1, true);
        fireEvent.click(claimButtons[2]);
        expect(onClaim).toHaveBeenLastCalledWith(3, false);

        fireEvent.click(screen.getByRole('button', { name: 'Riscatta tutti (3)' }));
        expect(onClaimAll).toHaveBeenCalledTimes(1);
    });

    it('disables the claim-all button when nothing is ready', () => {
        const idle = { ...state, tiers: state.tiers.map((entry) => ({ ...entry, claimable: false })) };
        render(<BattlePassContentView state={idle} {...noop} />);

        const button = screen.getByRole('button', { name: 'Riscatta tutti' }) as HTMLButtonElement;
        expect(button.disabled).toBe(true);
    });

    it('lists the tasks, filters them and shows the levels of the selected one', () => {
        const onLink = vi.fn();
        const { container } = render(<BattlePassContentView state={state} onClaim={vi.fn()} onClaimAll={vi.fn()} onLink={onLink} />);
        const list = screen.getByTestId('battlepass-tasks');
        const detail = screen.getByTestId('battlepass-task-detail');
        const titles = () => [...list.querySelectorAll('.battlepass-task__title')].map((title) => title.textContent);

        expect(screen.getByText('1 / 3 completati')).toBeInTheDocument();
        expect(titles()).toEqual(['Compito 1', 'Compito 2', 'Compito 3']);
        expect(list.querySelector('.battlepass-task.is-done .battlepass-task__title')?.textContent).toBe('Compito 2');
        expect(list.querySelector('.battlepass-task')?.textContent).toContain('3 / 5');
        expect(list.querySelector('.battlepass-task')?.textContent).toContain('+50 XP');

        // The first task is selected until another is picked.
        expect(within(detail).getByText('Compito 1')).toBeInTheDocument();
        expect(detail.querySelectorAll('.battlepass-task-level')).toHaveLength(2);
        expect(within(detail).getByText('Livello 2')).toBeInTheDocument();
        // 3 of 5: the first level is the one being worked on, none is reached yet.
        expect([...detail.querySelectorAll('.battlepass-task-level')].map((level) => level.className)).toEqual([
            'battlepass-task-level is-current',
            'battlepass-task-level'
        ]);
        expect(within(detail).getByText('Suggerimento')).toBeInTheDocument();
        fireEvent.click(within(detail).getByRole('button', { name: 'Apri il navigatore' }));
        expect(onLink).toHaveBeenLastCalledWith('navigator/show');

        fireEvent.click(within(list).getByText('Compito 3'));
        expect(within(detail).getByText('Conta ogni acquisto fatto dal catalogo.')).toBeInTheDocument();
        fireEvent.click(within(detail).getByRole('button', { name: 'Apri il catalogo' }));
        expect(onLink).toHaveBeenLastCalledWith('catalog/show');

        fireEvent.click(screen.getByRole('button', { name: 'Completati' }));
        expect(titles()).toEqual(['Compito 2']);
        expect(detail.querySelectorAll('.battlepass-task-level.is-reached')).toHaveLength(2);
        expect(detail.querySelector('.battlepass-task-level.is-current')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'In corso' }));
        expect(titles()).toEqual(['Compito 1', 'Compito 3']);

        fireEvent.click(screen.getByRole('button', { name: 'Tutti' }));
        expect(titles()).toHaveLength(3);
        expect(container.querySelector('.battlepass-task.is-active .battlepass-task__title')?.textContent).toBe('Compito 3');
    });

    it('shows the unit of a timed task and opens the window each kind of task needs', () => {
        const onLink = vi.fn();
        const tasks = [task(1, 'online_time', 45, [[60, 50], [120, 100]]), task(2, 'login_days', 3, [[7, 100]]), task(3, 'achievement', 0, [[5, 100]])];

        render(<BattlePassContentView state={{ ...state, tasks }} onClaim={vi.fn()} onClaimAll={vi.fn()} onLink={onLink} />);

        const list = screen.getByTestId('battlepass-tasks');
        const detail = screen.getByTestId('battlepass-task-detail');
        const progress = (root: Element) => [...root.querySelectorAll('.battlepass-task__progress')].map((entry) => entry.textContent);

        expect(progress(list)).toEqual(['45 / 60 min', '3 / 7', '0 / 5']);
        expect(progress(detail)).toEqual(['45 / 60 min', '45 / 120 min']);
        // Time and logins count on their own: there is no window to send the player to.
        expect(within(detail).queryByRole('button')).toBeNull();

        fireEvent.click(within(list).getByText('Compito 3'));
        expect(within(detail).getByText('Conta ogni livello di traguardo che raggiungi.')).toBeInTheDocument();
        fireEvent.click(within(detail).getByRole('button', { name: 'Apri i traguardi' }));
        expect(onLink).toHaveBeenLastCalledWith('achievements/show');
    });

    it('says so when the season has no tasks or the filter leaves none', () => {
        const { rerender } = render(<BattlePassContentView state={{ ...state, tasks: [] }} {...noop} />);
        expect(screen.getByText('Questa stagione non ha compiti.')).toBeInTheDocument();
        expect(screen.getByTestId('battlepass-task-detail').textContent).toBe('');

        rerender(<BattlePassContentView state={{ ...state, tasks: [state.tasks[0]] }} {...noop} />);
        fireEvent.click(screen.getByRole('button', { name: 'Completati' }));
        expect(screen.getByText('Nessun compito in questo elenco.')).toBeInTheDocument();
    });

    it('sends who is not premium to the club and tells who is that the extra rewards are open', () => {
        const onLink = vi.fn();
        const { rerender } = render(<BattlePassContentView state={state} onClaim={vi.fn()} onClaimAll={vi.fn()} onLink={onLink} />);

        fireEvent.click(screen.getByRole('button', { name: 'Ottieni Premium' }));
        expect(onLink).toHaveBeenCalledWith('habboUI/open/hccenter');

        rerender(<BattlePassContentView state={{ ...state, premium: true }} onClaim={vi.fn()} onClaimAll={vi.fn()} onLink={onLink} />);
        expect(screen.queryByRole('button', { name: 'Ottieni Premium' })).toBeNull();
        // The locks come off the premium rewards with the pass.
        expect(screen.queryByLabelText('Solo Premium')).toBeNull();
        expect(screen.getByText('Premium attivo: puoi riscattare anche i premi extra.')).toBeInTheDocument();
    });
    it('says the season is over once its end has passed, instead of counting zero days', () => {
        const seconds = Math.floor(Date.now() / 1000);
        const { rerender } = render(<BattlePassContentView state={{ ...state, endsAt: seconds - 60 }} {...noop} />);

        expect(screen.getByText('Stagione terminata')).toBeInTheDocument();

        rerender(<BattlePassContentView state={{ ...state, endsAt: seconds + 3600 }} {...noop} />);
        expect(screen.getByText('Termina domani')).toBeInTheDocument();

        rerender(<BattlePassContentView state={{ ...state, endsAt: seconds + 3 * 86400 - 3600 }} {...noop} />);
        expect(screen.getByText('Termina tra 3 giorni')).toBeInTheDocument();
    });
});
