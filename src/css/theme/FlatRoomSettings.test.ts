import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The room settings window takes the room info's glass look: brand header
 * with the room name under the title, the five tabs as pills, then glass
 * fields, check rows and panes on every tab.
 */
describe('flat room settings', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatRoomSettings.css');
    const entry = read('src/index.tsx');
    const dir = 'src/components/navigator/views/room-settings/';
    const view = read(`${dir}NavigatorRoomSettingsView.tsx`);
    const tabs = ['Basic', 'Access', 'Rights', 'VipChat', 'Mod'].map((tab) => read(`${dir}NavigatorRoomSettings${tab}TabView.tsx`));
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the AIR sheet and loads after the room info theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets).not.toContain('./css/room/NavigatorRoomSettings.css');
        expect(stylesheets.indexOf('./css/theme/FlatRoomSettings.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatRoomInfo.css'));
    });

    it('scopes every rule under the room settings window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/:where\((?:[^()]|\([^()]*\))*\)/g, ':where()')
            .split('}')
            .map((block) => block.split('{')[0].trim())
            .filter((selector) => selector && !selector.startsWith('@'))
            .flatMap((selector) => selector.split(',').map((part) => part.trim()));

        expect(selectors.length).toBeGreaterThan(40);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-(card-shell\.nitro-)?room-settings/);
    });

    it('draws the brand header with the rooms sprite at 2x and the room name under the title', () => {
        expect(view).toContain('headerText=""');
        expect(view).toContain('isResizable={false}');
        expect(view).toContain('className="nitro-room-settings__brand-title"');
        expect(view).toContain('className="nitro-room-settings__brand-subtitle" title={roomData.roomName}');
        expect(rule('.nitro-room-settings__brand-icon')).toContain('width: 88px');
        expect(rule('.nitro-room-settings__brand-icon img')).toContain('height: 60px');
        expect(rule('.nitro-room-settings__brand-icon img')).toContain('image-rendering: pixelated');
        expect(rule('.nitro-room-settings .nitro-card-header-shell')).toContain('min-height: var(--room-settings-header-h) !important');
    });

    it('turns the five tabs into pills, the active one on the accent', () => {
        expect(view).not.toContain('NitroCardTabsView');
        expect(view).toContain('className={`nitro-room-settings__tab${currentTab === tab ? \' is-active\' : \'\'}`}');
        expect(rule('.nitro-room-settings__tabs')).toContain('grid-template-columns: repeat(5, minmax(0, 1fr))');
        expect(rule('.nitro-room-settings__tab')).toContain('border-radius: var(--ui-radius-pill)');
        expect(rule('.nitro-room-settings__tab.is-active')).toContain('background: var(--ui-accent)');
        expect(rule('.nitro-room-settings__tab.is-active')).toContain('color: var(--ui-accent-text)');
    });

    it('skins the text fields as glass and keeps the native check glyph on the accent', () => {
        const fields = rule('.nitro-room-settings :where(input:not([type="checkbox"]):not([type="radio"]), select, textarea)');

        expect(fields).toContain('border-radius: var(--room-settings-radius) !important');
        expect(fields).toContain('background: var(--room-settings-field-fill) !important');
        expect(rule('.nitro-room-settings :where(input[type="checkbox"], input[type="radio"])')).toContain('accent-color: var(--ui-accent)');
        expect(rule('.nitro-room-settings :where(input[type="checkbox"], input[type="radio"])')).not.toContain('background');
        expect(rule('.nitro-room-settings__check')).toContain('background: var(--ui-pane)');
        expect(rule('.nitro-room-settings__section')).toContain('border-radius: var(--ui-radius-card)');
    });

    it('drops the Bootstrap form classes and the AIR primitives from every tab', () => {
        for (const tab of tabs) {
            expect(tab).not.toMatch(/form-(control|select|check)/);
            expect(tab).not.toMatch(/<(Column|Flex|Grid|Text|Button)\b/);
            expect(tab).not.toContain('nitro-card-panel');
        }
    });

    it('paints the delete and clear-rights pills red with white bold text', () => {
        expect(tabs[0]).toContain('className="nitro-room-settings__pill nitro-room-settings__pill--danger" onClick={deleteRoom}');
        expect(tabs[2]).toContain('nitro-room-settings__pill nitro-room-settings__pill--danger');
        expect(rule('.nitro-room-settings__pill--danger')).toContain('background: var(--ui-danger)');

        const white = rule('.nitro-room-settings__pill.nitro-room-settings__pill--danger,\n.nitro-room-settings__pill.nitro-room-settings__pill--danger > span,\n.nitro-room-settings__pill.nitro-room-settings__pill--danger svg');

        expect(white).toContain('color: var(--ui-text-inverse)');
        expect(white).toContain('font-weight: 800');
    });

    it('keeps a definite height on laptop viewports so the flex content cannot collapse', () => {
        const small = css.match(/@media \(max-width: 520px\), \(max-height: 600px\) \{\n\s+\.nitro-card-shell\.nitro-room-settings \{([^}]+)\}/)?.[1] ?? '';

        expect(small).toContain('height: min(580px, calc(100vh - 24px))');
        expect(small).not.toContain('height: auto');
        expect(rule('.nitro-room-settings .nitro-room-settings__content')).toContain('flex: 1 1 0');
    });
});
