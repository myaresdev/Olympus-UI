import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The standalone group window takes the profile's group card: brand header
 * with the group name under the title, badge on its own tile, link pills and
 * the join/leave pill. The AIR replica in GroupView.css is gone.
 */
describe('flat group info', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatGroupInfo.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/groups/views/GroupInformationStandaloneView.tsx');
    const legacy = read('src/css/groups/GroupView.css');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the AIR replica and loads after the profile theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(legacy).not.toContain('.nitro-group-information-standalone');
        expect(stylesheets.indexOf('./css/theme/FlatGroupInfo.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatProfile.css'));
    });

    it('touches nothing outside the group window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector && !selector.startsWith('@'));

        expect(selectors.length).toBeGreaterThan(20);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-(card-shell\.nitro-)?group-(information-standalone|info__)/);
    });

    it('opens as a 440px window with the brand header and no shared groups chrome', () => {
        expect(view).toContain('className="nitro-group-information-standalone min-w-0 w-[440px]"');
        expect(view).not.toContain('nitro-groups-window');
        expect(view).toContain('<NitroCardHeaderView headerText="" onCloseClick');
        expect(view).toContain('className="nitro-group-info__brand-title"');
        expect(view).toContain('className="nitro-group-info__brand-subtitle">{groupInformation.title}');
        expect(rule('.nitro-card-shell.nitro-group-information-standalone')).toContain('--group-info-header-h: 76px');
        expect(rule('.nitro-group-information-standalone .nitro-card-header-shell')).toContain('min-height: var(--group-info-header-h) !important');
        expect(rule('.nitro-group-info__brand-title')).toContain('font-size: 22px');
    });

    it('draws the profile group card: badge tile, link pills, accent action pill', () => {
        expect(rule('.nitro-group-information-standalone .nitro-extended-profile-group-info')).toContain('grid-template-columns: var(--group-info-badge) minmax(0, 1fr)');
        expect(rule('.nitro-group-information-standalone .nitro-extended-profile-group-info__badge-wrap')).toContain('background: var(--ui-surface)');
        expect(rule('.nitro-group-information-standalone .nitro-extended-profile-group-info__links > *')).toContain('border-radius: var(--ui-radius-pill)');
        expect(rule('.nitro-group-information-standalone .nitro-extended-profile-group-info__button')).toContain('background-image: var(--ui-pill-active-fill) !important');
        expect(rule('.nitro-group-information-standalone .nitro-extended-profile-group-info__button.is-disabled')).toContain('color: var(--ui-text-muted) !important');
    });
});
