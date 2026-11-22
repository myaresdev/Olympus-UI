import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The game list is a flat window like the rest of the UI, not a fullscreen
 * overlay of its own: card header with the round close button, panes on the
 * theme tokens, pills and links from the shared form sheet.
 */
describe('game center window', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const view = read('src/components/game-center/GameCenterView.tsx');
    const tile = read('src/components/game-center/views/GameTileView.tsx');
    const css = read('src/css/game-center/GameCenterView.css');
    const hub = css.slice(0, css.indexOf('.game-center-stage {'));
    const rule = (selector: string) => hub.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('opens as a flat card with the shared header', () => {
        expect(view).toContain('<NitroCardView className="nitro-game-center ui-flat');
        expect(view).toContain('<NitroCardHeaderView');
        expect(view).toContain('onCloseClick={() => setIsVisible(false)}');
        expect(view).not.toContain('game-center-main');
        expect(css).not.toContain('.game-center-main');
        expect(css).not.toContain('.game-center-header');
    });

    it('leaves the screen to a game running in the stage frame', () => {
        expect(view).toContain('{!gameURL && (');
        expect(view).toContain('<GameStageView />');
        expect(css).toContain('.game-center-stage {');
    });

    it('draws the tile on the theme tokens, with no colour of its own', () => {
        expect(rule('.game-tile')).toContain('background: var(--ui-pane);');
        expect(rule('.game-tile')).toContain('box-shadow: var(--ui-pane-glow);');
        expect(rule('.game-tile__desc')).toContain('color: var(--ui-text-muted);');
        expect(rule('.game-tile__error')).toContain('color: var(--ui-danger);');
        expect(hub).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    });

    it('shows the SnowStorm artwork pixel for pixel', () => {
        const banner = rule('.game-tile__banner');

        expect(view).toContain('ui-flat w-[470px]');
        expect(banner).toContain("bg_vista_2.png') center top 116px / 444px 187px no-repeat");
        expect(banner).toContain("bg_sunshine.png') center top / 569px 144px no-repeat");
        expect(banner).toContain("bg_sky.png') left top / auto 158px repeat-x");
        expect(banner).toContain('image-rendering: pixelated;');
        expect(tile).toContain("import snowStormLogo from '../../../assets/images/snowstorm/original/snowstorm_logo.png'");
        expect(tile).toContain('height={83} src={snowStormLogo} width={308}');
        expect(rule('.game-tile__logo')).toContain('max-width: none;');
        expect(rule('.game-tile__desc')).not.toContain('line-clamp');
    });

    it('uses the shared pills instead of the SnowWar buttons', () => {
        expect(tile).toContain("className={`ui-pill ui-pill--accent${(blockSeconds > 0) ? ' game-tile__play--blocked' : ''}`}");
        expect(tile).toContain("localizeWithFallback('gamecenter.play_now', 'Play now')");
        expect(tile).toContain('className="ui-pill" type="button" onClick={() => setInstructionsOpen(true)}');
        expect(tile).toContain('className="ui-pill ui-pill--danger" type="button" onClick={() => leaveQueue()}');
        expect(tile).toContain('className="ui-pill" type="button" onClick={() => requestLeaderboard(true, false, 0)}');
        expect(tile).toContain("localizeWithFallback('gamecenter.leaderboard', 'Leaderboard')");
        expect(tile).not.toContain('snowwar-button');
        expect(tile).not.toContain('game-tile__link');
    });

    it('shows the games left, the token offers and the leave block inside the flat tile', () => {
        expect(tile).toContain('className="ui-inline ui-inline--between game-tile__games-left"');
        expect(tile).toContain('<span className="ui-eyebrow">{localizeWithFallback(\'snowwar.buy_more_games\', \'Buy more games:\')}</span>');
        expect(tile).toContain('className="ui-link game-tile__vip"');
        expect(tile).toContain('disabled={blockSeconds > 0}');
        expect(rule('.game-tile__games-left-count')).toContain('color: var(--ui-primary);');
        expect(rule('.game-tile__games-left-count--red')).toContain('color: var(--ui-danger);');
        // The token bitmaps are the original 52x62 art, one screen pixel per pixel.
        expect(rule('.game-tile__token')).toMatch(/width: 52px;[^}]*height: 62px;/);
        expect(rule('.game-tile__token')).toContain('image-rendering: pixelated;');
    });

    it('opens the how-to-play pages inside the card, in place of the list', () => {
        expect(view).toContain("case 'show':");
        expect(view).toContain('{instructionsOpen ? (');
        expect(view).toContain('<SnowWarInstructionsView />');
        expect(read('src/components/game-center/views/snowwar/SnowWarInstructionsView.tsx')).toContain('className="ui-pill snowwar-instructions__back"');
        expect(rule('.snowwar-instructions')).toContain('background: var(--ui-pane);');
        expect(rule('.snowwar-instructions')).toContain('font-family: var(--ui-font);');
    });

    it('lists the games that cannot be played yet as rows, by name and without artwork', () => {
        expect(view).toContain("const PLAYABLE_GAME = 'snowwar';");
        expect(view).toContain('{playable.map((game) => <GameTileView key={game.gameId} game={game} />)}');
        expect(view).toContain('className="ui-row ui-row--muted game-center-upcoming"');
        expect(view).toContain('localizeWithFallback(`gamecenter.${game.gameNameId}.name`');
        expect(view).not.toContain('<img');
        expect(view).not.toContain('game-tile-grid');
        expect(css).not.toContain('.game-tile-grid');
    });
});
