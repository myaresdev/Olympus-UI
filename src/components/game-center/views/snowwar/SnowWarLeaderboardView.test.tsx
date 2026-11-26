import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SnowWarLeaderboardView } from './SnowWarLeaderboardView';

const mocks = vi.hoisted(() => ({ snowWar: null as any, profile: vi.fn(), group: vi.fn() }));

vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<any>()),
    LocalizeText: (key: string) => key,
    GetSessionDataManager: () => ({ userId: 42 }),
    GetUserProfile: mocks.profile,
    GetGroupInformation: mocks.group
}));

vi.mock('../../../../common', () => ({
    LayoutAvatarImageView: () => <div />,
    LayoutBadgeImageView: () => <div />,
    NitroCardView: ({ children, className }: any) => <div className={ className }>{ children }</div>,
    NitroCardHeaderView: ({ headerText, onCloseClick }: any) => <button aria-label="close" data-title={ headerText } type="button" onClick={ onCloseClick } />,
    NitroCardContentView: ({ children }: any) => <div>{ children }</div>
}));

vi.mock('../../../../hooks', () => ({ useSnowWar: () => mocks.snowWar }));

const entry = (userId: number, rank: number, gender = 'M') => ({ userId, rank, score: 1000 - rank, name: `name${ userId }`, figure: 'hd', gender });

describe('SnowWarLeaderboardView', () =>
{
    beforeEach(() =>
    {
        mocks.profile.mockReset();
        mocks.snowWar = {
            leaderboard: {
                isOpen: true, weekly: true, friendsOnly: false, groups: false, favouriteGroupId: -1, loading: false,
                year: 2026, week: 42, maxOffset: 2, currentOffset: 0, minutesUntilReset: 60, totalListSize: 3,
                entries: [ entry(1, 1), entry(2, 2), entry(42, 9) ]
            },
            requestLeaderboard: vi.fn(),
            closeLeaderboard: vi.fn()
        };
    });

    afterEach(() => cleanup());

    it('is a flat card that closes from its header, with the active filters pressed', () =>
    {
        const { container } = render(<SnowWarLeaderboardView />);

        expect(container.querySelector('.nitro-snowwar-leaderboard.ui-flat')).not.toBeNull();
        expect(container.querySelector('[class*="snowwar-leaderboard-overlay"], [class*="snowwar-leaderboard-frame"], img')).toBeNull();
        expect(screen.getByLabelText('close').getAttribute('data-title')).toBe('Top Scores');
        expect([ ...container.querySelectorAll('.ui-pill[aria-pressed="true"]') ].map(pill => pill.textContent)).toEqual([ 'Top Scores', 'This week' ]);
        expect(screen.getByText(/^Reset: 0d 1h [01]m$/)).not.toBeNull();

        fireEvent.click(screen.getByLabelText('close'));
        expect(mocks.snowWar.closeLeaderboard).toHaveBeenCalledTimes(1);
    });

    it('pages the table by eight', () =>
    {
        mocks.snowWar.leaderboard = { ...mocks.snowWar.leaderboard, entries: Array.from({ length: 12 }, (_, index) => entry(index + 100, index + 1)) };
        const { container } = render(<SnowWarLeaderboardView />);
        const names = () => [ ...container.querySelectorAll('.snowwar-leaderboard__name') ].map(name => name.textContent);

        expect(names()).toHaveLength(8);
        expect(screen.queryByLabelText('Scroll up')).toBeNull();

        fireEvent.click(screen.getByLabelText('Scroll down'));
        expect(names()).toEqual([ 'name104', 'name105', 'name106', 'name107', 'name108', 'name109', 'name110', 'name111' ]);
        expect(screen.queryByLabelText('Scroll down')).toBeNull();

        fireEvent.click(screen.getByLabelText('Scroll up'));
        expect(names()[0]).toBe('name100');
    });

    it('switches category and period', () =>
    {
        render(<SnowWarLeaderboardView />);

        fireEvent.click(screen.getByText('Friends Scores'));
        expect(mocks.snowWar.requestLeaderboard).toHaveBeenLastCalledWith(true, true, 0, false);

        fireEvent.click(screen.getByText('All time'));
        expect(mocks.snowWar.requestLeaderboard).toHaveBeenLastCalledWith(false, false, 0, false);

        fireEvent.click(screen.getByText('Groups'));
        expect(mocks.snowWar.requestLeaderboard).toHaveBeenLastCalledWith(true, false, 0, true);
    });

    it('goes back a week with the left arrow and shows no forward arrow on the current week', () =>
    {
        render(<SnowWarLeaderboardView />);

        expect(screen.queryByLabelText('Next week')).toBeNull();
        fireEvent.click(screen.getByLabelText('Previous week'));
        expect(mocks.snowWar.requestLeaderboard).toHaveBeenLastCalledWith(true, false, 1, false);
    });

    it('highlights the own row and opens a profile from a head', () =>
    {
        const { container } = render(<SnowWarLeaderboardView />);

        expect(container.querySelector('.snowwar-leaderboard__row.is-own')?.textContent).toContain('name42');
        fireEvent.click(container.querySelectorAll('.snowwar-leaderboard__avatar')[0]);
        expect(mocks.profile).toHaveBeenCalledWith(1);
    });

    it('opens a group from a group row', () =>
    {
        mocks.snowWar.leaderboard = { ...mocks.snowWar.leaderboard, groups: true, favouriteGroupId: 7, entries: [ entry(7, 1, 'g') ] };
        const { container } = render(<SnowWarLeaderboardView />);

        expect(container.querySelector('.snowwar-leaderboard__row.is-own')).not.toBeNull();
        fireEvent.click(container.querySelector('.snowwar-leaderboard__avatar'));
        expect(mocks.group).toHaveBeenCalledWith(7);
    });
});
