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

    it('draws the tiles on the theme tokens, with no colour of its own', () => {
        expect(rule('.game-tile')).toContain('background: var(--ui-pane);');
        expect(rule('.game-tile')).toContain('box-shadow: var(--ui-pane-glow);');
        expect(rule('.game-tile__desc')).toContain('color: var(--ui-text-muted);');
        expect(rule('.game-tile__error')).toContain('color: var(--ui-danger);');
        expect(hub).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    });

    it('uses the shared pills and link instead of the SnowWar buttons', () => {
        expect(tile).toContain('className="ui-pill ui-pill--accent ui-pill--sm" type="button" onClick={onPlay}');
        expect(tile).toContain('className="ui-pill ui-pill--danger ui-pill--sm" type="button" onClick={() => leaveQueue()}');
        expect(tile).toContain('className="ui-link" type="button" onClick={() => requestLeaderboard(true, false, 0)}');
        expect(tile).not.toContain('snowwar-button');
    });

    it('hides a logo the hotel does not have', () => {
        expect(tile).toContain('onError={() => setLogoMissing(true)}');
        expect(tile).toContain('{!logoMissing && (');
    });
});
