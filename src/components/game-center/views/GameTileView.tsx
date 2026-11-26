import { GameConfigurationData, JoinQueueMessageComposer, PurchaseSnowWarGameTokensOfferComposer, SnowWarGameTokenOffer } from '@olympus/renderer';
import { CSSProperties, FC, useEffect, useRef, useState } from 'react';
import {
    ColorUtils,
    CreateLinkEvent,
    formatSnowWarBlockCountdown,
    GetConfigurationRecord,
    GetConfigurationValue,
    getGamesLeftStatus,
    getSnowWarTokenPrice,
    LocalizeText,
    localizeWithFallback,
    SendMessageComposer,
    SNOWWAR_TOKEN_BUTTONS,
    snowWarBlockSecondsLeft
} from '../../../api';
import { SNOWWAR_AIR_ASSETS } from '../../../assets/images/snowstorm/air';
import snowStormLogo from '../../../assets/images/snowstorm/original/snowstorm_logo.png';
import { useGameCenter, useNotification, useSnowWar } from '../../../hooks';
import { snowWarErrorText } from './snowwar/SnowWarErrorTexts';

/**
 * SnowStorm in the game center window: the original artwork at its own pixel
 * size, the description and the actions. Play joins the queue on the server;
 * the queue/countdown status takes the place of the description until the
 * match starts and the arena takes over the screen.
 */
export const GameTileView: FC<{ game: GameConfigurationData }> = ({ game }) =>
{
    const { accountStatus, setSelectedGame, blockedUntil, setInstructionsOpen, tokenOffers, gameOffline = false } = useGameCenter();
    const { showConfirm = null } = useNotification();
    const { phase, queuePosition, queueSize, lobbySeconds, queueInfo, errorCode, arenaQueuePosition = -1, leaveQueue, requestLeaderboard, startEditing } = useSnowWar();
    const [now, setNow] = useState(() => Date.now());
    const tokenConfirmOpenRef = useRef(false);

    // Tick once a second while the leave block runs.
    useEffect(() =>
    {
        const tick = () => setNow(Date.now());
        const first = setTimeout(tick, 0);
        const interval = (blockedUntil > Date.now()) ? setInterval(tick, 1000) : null;

        return () =>
        {
            clearTimeout(first);
            if (interval) clearInterval(interval);
        };
    }, [blockedUntil]);

    const blockSeconds = snowWarBlockSecondsLeft(blockedUntil, now);

    const inQueue = (phase === 'queued') || (phase === 'lobby');
    // Not enough players yet to start the countdown - show "awaiting players"
    // (X/min) instead of a bare "1/1" queue position.
    const minPlayers = queueInfo?.minPlayers ?? 0;
    const awaitingPlayers = (phase === 'queued') && (minPlayers > 1) && (queueSize < minPlayers);

    // The counter is hidden for unlimited accounts; with no games left there is
    // no play button, only the offers that add games.
    const freeGamesLeft = accountStatus?.freeGamesLeft ?? -1;
    const gamesLeft = getGamesLeftStatus(freeGamesLeft, accountStatus?.hasUnlimitedGames ?? true);
    const tokenButtons = SNOWWAR_TOKEN_BUTTONS
        .map(button => ({ button, offer: (tokenOffers ?? []).find(offer => offer.localizationId === button.localizationId) }))
        .filter(entry => !!entry.offer);
    const showLeaderboard = GetConfigurationValue<boolean>('games.highscores.enabled', true);

    const openClubCenter = () =>
    {
        const links = GetConfigurationRecord('catalog.links');
        CreateLinkEvent(`catalog/open/${links?.['hc.buy_hc'] ?? 'habbo_club'}`);
    };

    // Confirm with the price, then buy the offer.
    const buyTokens = (offer: SnowWarGameTokenOffer, games: number) =>
    {
        const price = getSnowWarTokenPrice(offer.priceInCredits, offer.priceInActivityPoints, offer.activityPointType);
        const priceText = LocalizeText(price.key, price.parameters, price.replacements);
        const message = LocalizeText('catalog.purchase.confirmation.dialog.costs', ['offer_name', 'price'], [`${games}x SnowStorm`, priceText]);
        const buy = () => SendMessageComposer(new PurchaseSnowWarGameTokensOfferComposer(offer.offerId));

        if (!showConfirm) return buy();

        // A double click stacked two price confirms, and accepting both bought twice.
        if (tokenConfirmOpenRef.current) return;
        tokenConfirmOpenRef.current = true;
        const release = () =>
        {
            tokenConfirmOpenRef.current = false;
        };

        showConfirm(
            message,
            () =>
            {
                release();
                buy();
            },
            release,
            null,
            null,
            localizeWithFallback('catalog.purchase.confirmation.dialog.title', 'Order Info'));
    };

    const onPlay = () =>
    {
        setSelectedGame(game);
        SendMessageComposer(new JoinQueueMessageComposer(game.gameId));
    };

    const title = localizeWithFallback(`gamecenter.${game.gameNameId}.description_title`, game.gameNameId);
    const description = localizeWithFallback(`gamecenter.${game.gameNameId}.description_content`, '');
    const errorText = ((phase === 'idle') && errorCode) ? snowWarErrorText(errorCode) : null;

    const queueStatus = ((phase === 'queued') && (arenaQueuePosition > 0))
        ? localizeWithFallback('snowwar.lobby_arena_queue_position', 'Position in queue: %position%').replace('%position%', arenaQueuePosition.toString())
        : (phase !== 'queued')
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
                {!inQueue && gamesLeft.showCounter && (
                    <div className="ui-inline ui-inline--between game-tile__games-left">
                        <span>{localizeWithFallback('snowwar.games_left', 'Total Games Left:')}</span>
                        <span className={`game-tile__games-left-count game-tile__games-left-count--${gamesLeft.counterTone}`}>{freeGamesLeft}</span>
                    </div>
                )}
                {!inQueue && gamesLeft.showCounter && (tokenButtons.length > 0) && (
                    <div className="game-tile__tokens">
                        <span className="ui-eyebrow">{localizeWithFallback('snowwar.buy_more_games', 'Buy more games:')}</span>
                        <div className="game-tile__token-buttons">
                            {tokenButtons.map(({ button, offer }) => (
                                <button
                                    key={offer.offerId}
                                    aria-label={`${button.games}`}
                                    className="game-tile__token"
                                    style={{ '--token-image': `url(${SNOWWAR_AIR_ASSETS[button.asset]})`, '--token-image-hi': `url(${SNOWWAR_AIR_ASSETS[`${button.asset}_hi`]})` } as CSSProperties}
                                    type="button"
                                    onClick={() => buyTokens(offer, button.games)} />
                            ))}
                        </div>
                    </div>
                )}
                {!inQueue && gamesLeft.showCounter && (
                    <button className="ui-link game-tile__vip" type="button" onClick={openClubCenter}>
                        <img alt="" className="game-tile__hc-icon" src={SNOWWAR_AIR_ASSETS.hc_icon} />
                        <span>{localizeWithFallback('snowwar.get_more_games', 'Get additional free daily games with HC!')}</span>
                    </button>
                )}
                {errorText && <div className="game-tile__error">{errorText}</div>}
                {!inQueue && gameOffline && (
                    <div className="game-tile__error">{localizeWithFallback('gamecenter.offline', 'This game is not available right now.')}</div>
                )}
                <div className="game-tile__actions">
                    {inQueue && (
                        <button className="ui-pill ui-pill--danger" type="button" onClick={() => leaveQueue()}>
                            {localizeWithFallback('snowwar.queue.leave', 'Leave queue')}
                        </button>
                    )}
                    {!inQueue && gamesLeft.canStart && !gameOffline && (
                        <button
                            className={`ui-pill ui-pill--accent${(blockSeconds > 0) ? ' game-tile__play--blocked' : ''}`}
                            disabled={blockSeconds > 0}
                            type="button"
                            onClick={onPlay}>
                            {(blockSeconds > 0)
                                ? formatSnowWarBlockCountdown(blockSeconds)
                                : localizeWithFallback('gamecenter.play_now', 'Play now')}
                        </button>
                    )}
                    {!inQueue && (
                        <button className="ui-pill" type="button" onClick={() => setInstructionsOpen(true)}>
                            {localizeWithFallback('snowwar.instructions.link', 'How To Play')}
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
