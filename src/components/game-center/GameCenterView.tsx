import { AddLinkEventTracker, Game2GetAccountGameStatusMessageComposer, GetGameStatusMessageComposer, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { useEffect } from 'react';
import { LocalizeText, SendMessageComposer } from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useGameCenter } from '../../hooks';
import { GameStageView } from './views/GameStageView';
import { GameTileView } from './views/GameTileView';

const localizeWithFallback = (key: string, fallback: string) =>
{
    const text = LocalizeText(key);
    return text && text !== key ? text : fallback;
};

export const GameCenterView = () => {
    const { isVisible, setIsVisible, games, selectedGame, accountStatus, gameURL } = useGameCenter();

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
                }
            },
            eventUrlPrefix: 'games/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [setIsVisible]);

    useEffect(() => {
        if (!selectedGame) return;

        SendMessageComposer(new GetGameStatusMessageComposer(selectedGame.gameId));
        SendMessageComposer(new Game2GetAccountGameStatusMessageComposer(selectedGame.gameId));
    }, [selectedGame]);

    if (!isVisible || !games || !accountStatus) return;

    // A game running in the stage frame owns the screen: the list would float over it.
    return (
        <>
            {!gameURL && (
                <NitroCardView className="nitro-game-center ui-flat w-[640px]" isResizable={false} theme="primary-slim" uniqueKey="game-center">
                    <NitroCardHeaderView headerText={localizeWithFallback('gamecenter.game_list_title', 'Choose a game')} onCloseClick={() => setIsVisible(false)} />
                    <NitroCardContentView classNames={['nitro-game-center__content']}>
                        <div className="game-tile-grid">
                            {games.map((game) => <GameTileView key={game.gameId} game={game} />)}
                        </div>
                    </NitroCardContentView>
                </NitroCardView>
            )}
            <GameStageView />
        </>
    );
};
