import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The achievements window drops the Habbo Air bitmap skin (blue title bar,
 * grey body, background PNGs for tiles and progress bars) for the flat theme
 * the other windows use: pane cards for the categories, a pill count, CSS
 * progress bars and the brand-row header. Only the category art is still an
 * image, and it comes from c_images/Quests like before.
 */
describe('flat achievements chrome', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatAchievements.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/achievements/AchievementsView.tsx');
    const tile = read('src/components/achievements/category-list/AchievementsCategoryListItemView.tsx');
    const listItem = read('src/components/achievements/achievement-list/AchievementListItemView.tsx');
    const bar = read('src/components/achievements/AchievementProgressBar.tsx');
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the Air stylesheet in the entry point', () => {
        expect(entry).toContain("import './css/theme/FlatAchievements.css';");
        expect(entry).not.toContain('AchievementsView.css');
    });

    it('touches no window other than the achievements', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.length).toBeGreaterThan(20);
        for (const selector of selectors) expect(selector).toMatch(/^\.(nitro-card-shell\.)?achievements-/);
    });

    it('uses the theme tokens, not the Air palette', () => {
        expect(css).not.toMatch(/#418db0|#dfdfdf|#8899a2|AirAchievementsUbuntu/);
        expect(css).not.toContain('image-rendering: pixelated;\n}\n\n.achievements-window .achievements-tile');
        expect(rule('.achievements-window .achievements-category')).toContain('background: var(--ui-pane);');
        expect(rule('.achievements-window .achievements-bar__fill')).toContain('background: var(--ui-pill-active-fill);');
        expect(rule('.achievements-header-title')).toContain('font-size: 22px;');
    });

    it('draws tiles and progress bars with CSS, the category art is the only image left', () => {
        expect(view).toContain('className="achievements-window"');
        expect(view).not.toContain('nitro-achievements-air');
        expect(tile).not.toMatch(/achievement_bkg_active|achievement_category_bkg_empty/);
        expect(tile).toContain('getAchievementCategoryImageUrl(category, progress)');
        expect(listItem).not.toMatch(/achievement_active|achievement_inactive/);
        expect(bar).not.toContain('ach_progressbar');
        expect(bar).toContain('role="progressbar"');
    });
});
