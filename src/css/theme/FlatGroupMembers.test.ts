import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The group members window takes the group manager's chrome: brand header with
 * the count over the group name, badge tile + search pill, filter pills, one
 * glass row per member with the admin actions, and a pager. The two SWF
 * replicas in GroupView.css are gone.
 */
describe('flat group members', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatGroupMembers.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/groups/views/GroupMembersView.tsx');
    const legacy = read('src/css/groups/GroupView.css');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the SWF replicas and loads after the group manager theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(legacy).not.toMatch(/\.nitro-group-members?\b|\.nitro-group-member-row/);
        expect(stylesheets.indexOf('./css/theme/FlatGroupMembers.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatGroupManager.css'));
    });

    it('touches nothing outside the members window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector && !selector.startsWith('@'));

        expect(selectors.length).toBeGreaterThan(30);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-(card-shell\.nitro-)?group-members(\b|__)/);
    });

    it('opens as a 440px window with the brand header and no shared groups chrome', () => {
        expect(view).toContain('className="nitro-group-members min-w-0 w-[440px]"');
        expect(view).not.toContain('nitro-groups-window');
        expect(view).not.toContain('nitro-friends-spritesheet');
        expect(view).not.toContain('icon-group-small');
        expect(view).toContain('<NitroCardHeaderView headerText="" onCloseClick');
        expect(view).toContain('className="nitro-group-members__brand-subtitle" title={membersData.groupTitle}');
        expect(rule('.nitro-card-shell.nitro-group-members')).toContain('--group-members-header-h: 76px');
        expect(rule('.nitro-group-members .nitro-card-header-shell')).toContain('min-height: var(--group-members-header-h) !important');
    });

    it('draws the toolbar, the filter pills and one glass row per member', () => {
        expect(view).toContain("{ level: 0, key: 'group.members.tab.all'");
        expect(view).toContain("{ level: 2, key: 'group.members.tab.pending'");
        expect(view).not.toContain('<select');
        expect(rule('.nitro-group-members__tabs')).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
        expect(rule('.nitro-group-members__tab.is-active')).toContain('background-image: var(--ui-pill-active-fill)');
        expect(rule('.nitro-group-members .nitro-group-members__search-input')).toContain('border-radius: var(--ui-radius-pill) !important');
        expect(rule('.nitro-group-members__row')).toContain('background: var(--ui-pane-strong)');
        expect(rule('.nitro-group-members__avatar .avatar-image')).toContain('width: 40px');
        expect(rule('.nitro-group-members__rank--owner')).toContain('color: #c98a00');
        expect(rule('.nitro-group-members__action--danger:hover')).toContain('color: var(--ui-danger)');
    });

    it('keeps the admin actions behind membersData.admin and shows the pager', () => {
        expect(view).toContain('{isAdmin && member.rank === GroupRank.REQUESTED && (');
        expect(view).toContain('{isAdmin && member.rank !== GroupRank.OWNER && member.id !== ownUserId && (');
        expect(view).toContain('className="nitro-group-members__page-input"');
        expect(rule('.nitro-group-members__page-button:disabled')).toContain('opacity: .35');
    });
});
