import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameTileView } from './GameTileView';

const mocks = vi.hoisted(() => ({
    gameCenter: null as any,
    snowWar: null as any,
    send: vi.fn(),
    link: vi.fn(),
    showConfirm: vi.fn()
}));

vi.mock('../../../api', async (importOriginal) => ({
    ...(await importOriginal<any>()),
    ColorUtils: { uintHexColor: () => '#000' },
    LocalizeText: (key: string, parameters: string[] = null, replacements: string[] = null) =>
        (parameters ? `${key}:${replacements.join(',')}` : key),
    GetConfigurationValue: (_key: string, fallback: any) => fallback,
    GetConfigurationRecord: () => ({ 'hc.buy_hc': 'hc_membership' }),
    SendMessageComposer: mocks.send,
    CreateLinkEvent: mocks.link
}));

vi.mock('../../../hooks', () => ({
    useGameCenter: () => mocks.gameCenter,
    useSnowWar: () => mocks.snowWar,
    useNotification: () => ({ showConfirm: mocks.showConfirm })
}));

const game = { gameId: 0, gameNameId: 'snowwar', bgColor: 0, assetUrl: '' } as any;

const offer = (offerId: number, localizationId: string) =>
    ({ offerId, localizationId, priceInCredits: 10, priceInActivityPoints: 0, activityPointType: 0 });

describe('GameTileView (SnowStorm tile in the flat game center)', () =>
{
    beforeEach(() =>
    {
        mocks.send.mockReset();
        mocks.link.mockReset();
        mocks.showConfirm.mockReset();
        mocks.gameCenter = {
            accountStatus: { freeGamesLeft: 3, hasUnlimitedGames: false },
            setSelectedGame: vi.fn(),
            blockedUntil: 0,
            setInstructionsOpen: vi.fn(),
            tokenOffers: [offer(1, 'GET_SNOWWAR_TOKENS'), offer(2, 'GET_SNOWWAR_TOKENS2'), offer(3, 'GET_SNOWWAR_TOKENS3')]
        };
        mocks.snowWar = {
            phase: 'idle', queuePosition: 0, queueSize: 0, lobbySeconds: 0, queueInfo: null, errorCode: 0, arenaQueuePosition: -1,
            leaveQueue: vi.fn(), requestLeaderboard: vi.fn(), startEditing: vi.fn()
        };
    });

    afterEach(() => cleanup());

    it('shows the games left, the three token buttons and the play pill', () =>
    {
        render(<GameTileView game={game} />);

        expect(screen.getByText('3').className).toContain('game-tile__games-left-count--blue');
        expect(screen.getByLabelText('10')).toBeTruthy();
        expect(screen.getByLabelText('100')).toBeTruthy();
        expect(screen.getByLabelText('300')).toBeTruthy();

        const play = screen.getByText('Play now');

        expect(play.className).toBe('ui-pill ui-pill--accent');
        fireEvent.click(play);
        expect(mocks.gameCenter.setSelectedGame).toHaveBeenCalledWith(game);
        expect(mocks.send).toHaveBeenCalledTimes(1);
    });

    it('confirms a token purchase with the price before buying', () =>
    {
        render(<GameTileView game={game} />);

        fireEvent.click(screen.getByLabelText('100'));
        expect(mocks.showConfirm).toHaveBeenCalledTimes(1);
        expect(mocks.showConfirm.mock.calls[0][0]).toContain('100x SnowStorm');
        expect(mocks.showConfirm.mock.calls[0][5]).toBe('Order Info');
        expect(mocks.send).not.toHaveBeenCalled();

        mocks.showConfirm.mock.calls[0][1]();
        expect(mocks.send).toHaveBeenCalledTimes(1);
    });

    it('opens one price confirm per purchase, even on a double click', () =>
    {
        render(<GameTileView game={game} />);

        fireEvent.click(screen.getByLabelText('10'));
        fireEvent.click(screen.getByLabelText('10'));
        expect(mocks.showConfirm).toHaveBeenCalledTimes(1);

        mocks.showConfirm.mock.calls[0][2]();
        expect(mocks.send).not.toHaveBeenCalled();

        fireEvent.click(screen.getByLabelText('10'));
        expect(mocks.showConfirm).toHaveBeenCalledTimes(2);
    });

    it('hides the play pill with no games left and keeps the offers', () =>
    {
        mocks.gameCenter.accountStatus = { freeGamesLeft: 0, hasUnlimitedGames: false };
        render(<GameTileView game={game} />);

        expect(screen.queryByText('Play now')).toBeNull();
        expect(screen.getByText('0').className).toContain('game-tile__games-left-count--red');
        expect(screen.getByLabelText('10')).toBeTruthy();
    });

    it('hides the counter, the token buttons and the HC link for unlimited games', () =>
    {
        mocks.gameCenter.accountStatus = { freeGamesLeft: -1, hasUnlimitedGames: true };
        render(<GameTileView game={game} />);

        expect(screen.queryByLabelText('10')).toBeNull();
        expect(screen.queryByText('Total Games Left:')).toBeNull();
        expect(screen.queryByText('Get additional free daily games with HC!')).toBeNull();
        expect(screen.getByText('Play now')).toBeTruthy();
    });

    it('opens the HC page of the catalog from the link under the counter', () =>
    {
        render(<GameTileView game={game} />);

        fireEvent.click(screen.getByText('Get additional free daily games with HC!'));
        expect(mocks.link).toHaveBeenCalledWith('catalog/open/hc_membership');
    });

    it('counts the leave block down on a disabled play pill', () =>
    {
        mocks.gameCenter.blockedUntil = Date.now() + 65_000;
        render(<GameTileView game={game} />);

        const button = screen.getByText(/^1:0[45]$/) as HTMLButtonElement;

        expect(button.disabled).toBe(true);
        expect(button.className).toContain('game-tile__play--blocked');
        fireEvent.click(button);
        expect(mocks.send).not.toHaveBeenCalled();
    });

    it('opens the how-to-play pages', () =>
    {
        render(<GameTileView game={game} />);

        fireEvent.click(screen.getByText('How To Play'));
        expect(mocks.gameCenter.setInstructionsOpen).toHaveBeenCalledWith(true);
    });

    it('asks for the weekly leaderboard of everyone', () =>
    {
        render(<GameTileView game={game} />);

        fireEvent.click(screen.getByText('Leaderboard'));
        expect(mocks.snowWar.requestLeaderboard).toHaveBeenCalledWith(true, false, 0);
    });

    it('swaps the tile for the queue status and the leave pill while queued', () =>
    {
        mocks.snowWar = { ...mocks.snowWar, phase: 'queued', queuePosition: 2, queueSize: 5 };
        render(<GameTileView game={game} />);

        expect(screen.getByText('In queue: 2 / 5')).toBeTruthy();
        expect(screen.queryByText('Play now')).toBeNull();
        expect(screen.queryByText('How To Play')).toBeNull();
        expect(screen.queryByLabelText('10')).toBeNull();

        fireEvent.click(screen.getByText('Leave queue'));
        expect(mocks.snowWar.leaveQueue).toHaveBeenCalledTimes(1);
    });

    it('shows the place in the arena queue when every arena is busy', () =>
    {
        mocks.snowWar = { ...mocks.snowWar, phase: 'queued', arenaQueuePosition: 4 };
        render(<GameTileView game={game} />);

        expect(screen.getByText('Position in queue: 4')).toBeTruthy();
    });

    it('swaps the play pill for the offline notice while the game is switched off', () =>
    {
        mocks.gameCenter.gameOffline = true;
        render(<GameTileView game={game} />);

        expect(screen.queryByText('Play now')).toBeNull();
        expect(screen.getByText('This game is not available right now.')).toBeTruthy();
        expect(screen.getByText('How To Play')).toBeTruthy();
    });
});
