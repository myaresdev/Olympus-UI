import { AddLinkEventTracker, Game2GetAccountGameStatusMessageComposer, GetGameStatusMessageComposer, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { useEffect } from 'react';
import { FaGamepad } from 'react-icons/fa';
import { localizeWithFallback, SendMessageComposer } from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useGameCenter } from '../../hooks';
import { GameStageView } from './views/GameStageView';
import { GameTileView } from './views/GameTileView';
import { SnowWarInstructionsView } from './views/snowwar/SnowWarInstructionsView';

// The one game this client can run; the rest of the server's list is announced only.
const PLAYABLE_GAME = 'snowwar';

export const GameCenterView = () => {
    const { isVisible, setIsVisible, games, selectedGame, accountStatus, gameURL, instructionsOpen } = useGameCenter();

    useEffect(() => {
        const toggleGameCenter = () => {
            setIsVisible((prev) => !prev);
        };

        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const value = url.split('/');

                switch (value[1]) {
                    case 'toggle':
                        toggleGameCenter();
                        break;
                    case 'show':
                        setIsVisible(true);
                        break;
                }
            },
            eventUrlPrefix: 'games/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [setIsVisible]);

    useEffect(() => {
        if (!selectedGame) return;

        /* The names are the client's: Arcturus answers the first with the account status (the games left)
           and the second with the status of the game (the maintenance flag). */
        SendMessageComposer(new GetGameStatusMessageComposer(selectedGame.gameId));
        SendMessageComposer(new Game2GetAccountGameStatusMessageComposer(selectedGame.gameId));
    }, [selectedGame]);

    if (!isVisible || !games || !accountStatus) return;

    const playable = games.filter((game) => game.gameNameId === PLAYABLE_GAME);
    const upcoming = games.filter((game) => game.gameNameId !== PLAYABLE_GAME);

    // A game running in the stage frame owns the screen: the list would float over it.
    return (
        <>
            {!gameURL && (
                <NitroCardView className="nitro-game-center ui-flat w-[470px]" isResizable={false} theme="primary-slim" uniqueKey="game-center">
                    <NitroCardHeaderView headerText={localizeWithFallback('gamecenter.game_list_title', 'Choose a game')} onCloseClick={() => setIsVisible(false)} />
                    <NitroCardContentView classNames={['nitro-game-center__content']}>
                        {instructionsOpen ? (
                            <SnowWarInstructionsView />
                        ) : (
                            <>
                                {playable.map((game) => <GameTileView key={game.gameId} game={game} />)}
                                {upcoming.length > 0 && <span className="ui-eyebrow">{localizeWithFallback('gamecenter.coming_soon', 'Coming soon!')}</span>}
                                {upcoming.map((game) => {
                                    const tagline = localizeWithFallback(`gamecenter.${game.gameNameId}.description_title`, '');
                                    const name = localizeWithFallback(`gamecenter.${game.gameNameId}.name`, tagline || game.gameNameId);
                                    const description = localizeWithFallback(`gamecenter.${game.gameNameId}.description_content`, (tagline !== name) ? tagline : '');

                                    return (
                                        <div key={game.gameId} className="ui-row ui-row--muted game-center-upcoming">
                                            <span className="ui-row__icon">
                                                <FaGamepad />
                                            </span>
                                            <span className="ui-row__copy">
                                                <span className="ui-row__title">{name}</span>
                                                {description && <span className="ui-row__desc">{description}</span>}
                                            </span>
                                        </div>
                                    );
                                })}
                            </>
                        )}
                    </NitroCardContentView>
                </NitroCardView>
            )}
            <GameStageView />
        </>
    );
};
