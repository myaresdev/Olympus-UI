import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The group manager takes the room settings window: brand header with the
 * group name under the title, pill tabs, a caption pane, glass fields, check
 * rows and the red delete pill. The AIR tab header in GroupView.css is gone.
 */
describe('flat group manager', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatGroupManager.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/groups/views/GroupManagerView.tsx');
    const identity = read('src/components/groups/views/tabs/GroupTabIdentityView.tsx');
    const settings = read('src/components/groups/views/tabs/GroupTabSettingsView.tsx');
    const legacy = read('src/css/groups/GroupView.css');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('drops the AIR tab header and loads after the group info theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(legacy).not.toContain('.nitro-groups-tab-header');
        expect(legacy).not.toContain('.nitro-group-tab-image');
        expect(view).not.toContain('nitro-groups-tab-header');
        expect(stylesheets.indexOf('./css/theme/FlatGroupManager.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatGroupInfo.css'));
    });

    it('touches nothing outside the group manager', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/:where\((?:[^()]|\([^()]*\))*\)/g, ':where()')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector && !selector.startsWith('@'));

        expect(selectors.length).toBeGreaterThan(25);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-(card-shell\.nitro-)?group-manager(\s|__|$)/);
    });

    it('opens as a 560px window with the brand header, pill tabs and no shared groups chrome', () => {
        expect(view).toContain('className="nitro-group-manager min-w-0 w-[560px]" isResizable={false}');
        expect(view).not.toContain('nitro-groups-window');
        expect(view).not.toContain('NitroCardTabsView');
        expect(view).toContain('<NitroCardHeaderView headerText="" onCloseClick={onClose}>');
        expect(view).toContain('className="nitro-group-manager__brand-subtitle" title={groupData.groupName}>{groupData.groupName}');
        expect(view).toContain("className={`nitro-group-manager__tab${currentTab === tab ? ' is-active' : ''}`}");
        expect(rule('.nitro-card-shell.nitro-group-manager')).toContain('--group-manager-header-h: 76px');
        expect(rule('.nitro-group-manager .nitro-card-header-shell')).toContain('min-height: var(--group-manager-header-h) !important');
        expect(rule('.nitro-group-manager__brand-title')).toContain('font-size: 22px');
        expect(rule('.nitro-group-manager__tabs')).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))');
        expect(rule('.nitro-group-manager__tab.is-active')).toContain('background-image: var(--ui-pill-active-fill)');
    });

    it('draws the caption pane, glass fields, check rows and the red delete pill', () => {
        expect(view).toContain('className="nitro-group-manager__section-title"');
        expect(rule('.nitro-group-manager__section')).toContain('background: var(--ui-pane)');
        expect(identity).toContain('className="col-span-3 nitro-group-manager__label"');
        expect(identity).toContain('<button className="nitro-group-manager__pill nitro-group-manager__pill--danger" type="button"');
        expect(identity).not.toMatch(/<Button\b/);
        expect(rule('.nitro-group-manager .nitro-group-manager__field')).toContain('flex-direction: column');
        expect(css).toContain('.nitro-group-manager :where(input:not([type="checkbox"]):not([type="radio"]), select, textarea) {');
        expect(rule('.nitro-group-manager .nitro-group-manager__pill.nitro-group-manager__pill--danger')).toContain('background-image: var(--group-manager-danger-fill) !important');
        expect(settings.match(/nitro-group-manager__check"/g)).toHaveLength(3);
        expect(rule('.nitro-group-manager .nitro-group-manager__check')).toContain('background: var(--ui-pane)');
        expect(view).toContain('className="nitro-group-manager__pane" overflow="hidden"');
        expect(css).toMatch(/\.nitro-group-manager \.nitro-group-manager__pane,\n\.nitro-group-manager \.nitro-group-manager__identity,\n\.nitro-group-manager \.nitro-group-manager__settings \{\n    overflow: visible !important;/);
        expect(rule('.nitro-group-manager .nitro-group-manager__content')).toContain('padding: 2px var(--group-manager-pad) 22px !important');
        expect(rule('.nitro-group-manager :where(input[type="checkbox"], input[type="radio"])')).toContain('accent-color: var(--ui-accent)');
    });
});
