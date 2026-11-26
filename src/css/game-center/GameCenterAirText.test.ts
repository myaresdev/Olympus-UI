import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(process.cwd(), 'src/css/game-center/GameCenterView.css'), 'utf8').replace(/\r\n/g, '\n');
const rule = (selector: string) => css.match(new RegExp(`(?:^|\\}|\\*/)\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]+)\\}`))?.[1] ?? '';

/**
 * The lobby, the arena and the results keep the original client text
 * (snowwar_ending). The game center window and the leaderboard are flat and
 * read the theme font, so the client face stops at the overlays.
 */
describe('SnowStorm overlay text', () => {
    it('is regular Ubuntu inside the overlays only, with the outlined captions on their own faces', () => {
        expect(css).not.toMatch(/font-family: Ubuntu,/);
        expect(css).toMatch(/:is\(\.snowwar-overlay, \.snowwar-toast\) :where\(\*\):not\(svg, svg \*, \.snowwar-stroke\) \{[^}]*HabboAirUbuntu/);
        expect(css).not.toContain('.game-center-main');
        expect(rule('.snowwar-stroke')).toContain('font-family: SnowWarUbuntuBold');
    });

    it('takes the outlined faces from the original client fonts already in the repo', () => {
        const faces = [...css.matchAll(/@font-face \{\s*font-family: (SnowWarUbuntu\w+);\s*src: url\('([^']+)'\)/g)].map((match) => [match[1], match[2]]);

        expect(faces).toEqual([
            ['SnowWarUbuntuThick', '../../assets/webfonts/org fonts/Habbo-t.ttf'],
            ['SnowWarUbuntuBold', '../../assets/webfonts/org fonts/Habbo-b.ttf']
        ]);

        for (const [, url] of faces) expect(existsSync(join(process.cwd(), 'src/css/game-center', url)), url).toBe(true);
    });

    it('uses the snowwar_ending sizes', () => {
        expect(rule('.snowwar-teams__cancel')).toMatch(/font-size: 12px;[^}]*font-weight: 400/);
        expect(rule('.snowwar-results__team-score')).toContain('font-size: 24px');
        expect(rule('.snowwar-results__player-name')).toContain('font-size: 14px');
        expect(rule('.snowwar-results__stat')).toContain('font-weight: 700');
        expect(rule('.snowwar-results__stat')).not.toContain('text-transform');
        expect(rule('.snowwar-results__spotlight-title')).toContain('font-size: 17px');
        expect(rule('.snowwar-results__spotlight-name')).toContain('font-size: 14px');
        expect(rule('.snowwar-loading__status')).toContain('font-size: 17px');
    });

    it('draws the leaderboard on the theme tokens, with nothing left of the AIR frame', () => {
        expect(css).not.toContain('.snowwar-leaderboard-overlay');
        expect(css).not.toContain('.snowwar-leaderboard-frame');
        expect(css).not.toMatch(/(^|\n)\.snowwar-leaderboard/);
        expect(rule('.nitro-snowwar-leaderboard .snowwar-leaderboard__row.is-own')).toContain('var(--ui-accent-soft)');
        expect(rule('.nitro-snowwar-leaderboard .snowwar-leaderboard__score')).toContain('font-family: var(--ui-font)');
    });

    it('keeps the green shiny thick skin for the snowwar_ending buttons, not for the tile pills', () => {
        expect(css).toMatch(/\.snowwar-results__buttons \.snowwar-button \{[^}]*border-image-source: var\(--habbo-skin-shiny-thick-green\);[^}]*border-radius: 0;[^}]*background: transparent;/);
        expect(css).toMatch(/\.snowwar-results__buttons \.snowwar-button:disabled \{[^}]*--habbo-skin-shiny-thick-disabled/);
        expect(css).not.toContain('.game-tile__play,');
        expect(css).not.toContain('.game-tile__link');
        expect(rule('.game-tile__play--blocked')).not.toContain('habbo-skin');

        const skin = readFileSync(join(process.cwd(), 'src/css/habbo/HabboSkin.css'), 'utf8');

        for (const name of ['green', 'green-hover', 'green-pressed', 'disabled']) expect(skin).toContain(`--habbo-skin-shiny-thick-${name}:`);
    });
});
