import { GameConfigurationData, JoinQueueMessageComposer } from '@olympus/renderer';
import { FC } from 'react';
import { ColorUtils, GetConfigurationValue, LocalizeText, SendMessageComposer } from '../../../api';
import snowStormLogo from '../../../assets/images/snowstorm/original/snowstorm_logo.png';
import { useGameCenter, useSnowWar } from '../../../hooks';

const localizeWithFallback = (key: string, fallback: string) =>
{
    const text = LocalizeText(key);
    return text && text !== key ? text : fallback;
};

const ERROR_TEXTS: Record<number, [string, string]> = {
    1: ['snowwar.error.queue_full', 'The queue is full, try again soon!'],
    2: ['snowwar.error.already_in_game', 'You are already in a game.'],
    3: ['snowwar.error.not_enough_players', 'Not enough players to start.'],
    4: ['snowwar.error.no_tickets', 'You have no games left.'],
    5: ['snowwar.error.internal', 'Something went wrong, try again.'],
};

/**
 * SnowStorm in the game center window: the original artwork at its own pixel
 * size, the description and the actions. Play joins the queue on the server;
 * the queue/countdown status takes the place of the description until the
 * match starts and the arena takes over the screen.
 */
export const GameTileView: FC<{ game: GameConfigurationData }> = ({ game }) =>
{
    const { accountStatus, setSelectedGame } = useGameCenter();
    const { phase, queuePosition, queueSize, lobbySeconds, queueInfo, errorCode, leaveQueue, requestLeaderboard, startEditing } = useSnowWar();

    const inQueue = (phase === 'queued') || (phase === 'lobby');
    // Not enough players yet to start the countdown - show "awaiting players"
    // (X/min) instead of a bare "1/1" queue position.
    const minPlayers = queueInfo?.minPlayers ?? 0;
    const awaitingPlayers = (phase === 'queued') && (minPlayers > 1) && (queueSize < minPlayers);

    const canPlay = accountStatus && (accountStatus.hasUnlimitedGames || (accountStatus.freeGamesLeft > 0));
    const showLeaderboard = GetConfigurationValue<boolean>('games.highscores.enabled', true);

    const onPlay = () =>
    {
        setSelectedGame(game);
        SendMessageComposer(new JoinQueueMessageComposer(game.gameId));
    };

    const title = localizeWithFallback(`gamecenter.${game.gameNameId}.description_title`, game.gameNameId);
    const description = localizeWithFallback(`gamecenter.${game.gameNameId}.description_content`, '');
    const errorEntry = ((phase === 'idle') && errorCode) ? (ERROR_TEXTS[errorCode] ?? ERROR_TEXTS[5]) : null;

    const queueStatus = (phase !== 'queued')
        ? localizeWithFallback('snowwar.queue.starting', 'Game starts in %seconds%s...').replace('%seconds%', lobbySeconds.toString())
        : awaitingPlayers
            ? localizeWithFallback('snowwar.queue.awaiting', 'Waiting for players: %count%/%min%')
                .replace('%count%', queueSize.toString())
                .replace('%min%', minPlayers.toString())
            : localizeWithFallback('snowwar.queue.position', 'In queue: %position% / %size%')
                .replace('%position%', queuePosition.toString())
                .replace('%size%', queueSize.toString());

    return (
        <div className="game-tile">
            <div className="game-tile__banner" style={{ backgroundColor: ColorUtils.uintHexColor(game.bgColor) }}>
                <img alt={title} className="game-tile__logo" height={83} src={snowStormLogo} width={308} />
            </div>
            <div className="game-tile__body">
                {inQueue && <div className="game-tile__queue">{queueStatus}</div>}
                {!inQueue && description && <p className="game-tile__desc">{description}</p>}
                {errorEntry && <div className="game-tile__error">{localizeWithFallback(errorEntry[0], errorEntry[1])}</div>}
                <div className="game-tile__actions">
                    {inQueue && (
                        <button className="ui-pill ui-pill--danger" type="button" onClick={() => leaveQueue()}>
                            {localizeWithFallback('snowwar.queue.leave', 'Leave queue')}
                        </button>
                    )}
                    {!inQueue && canPlay && (
                        <button className="ui-pill ui-pill--accent" type="button" onClick={onPlay}>
                            {localizeWithFallback('gamecenter.play_now', 'Play now')}
                        </button>
                    )}
                    {!inQueue && showLeaderboard && (
                        <button className="ui-pill" type="button" onClick={() => requestLeaderboard(true, false, 0)}>
                            {localizeWithFallback('gamecenter.leaderboard', 'Leaderboard')}
                        </button>
                    )}
                    {!inQueue && queueInfo?.canEdit && (
                        <button className="ui-pill" type="button" onClick={() => startEditing()}>
                            {localizeWithFallback('snowwar.editor.build_custom', 'Build Custom Arena')}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
