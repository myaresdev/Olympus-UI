import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The purse cog opens the user settings window straight away, and that window
 * takes the room settings' glass look: cog brand header, four pill tabs, glass
 * check rows and volume sliders, then the outbound links as pills.
 */
describe('flat user settings', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatUserSettings.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/user-settings/UserSettingsView.tsx');
    const volumeRow = read('src/components/user-settings/UserSettingsVolumeRow.tsx');
    const purse = read('src/components/purse/PurseView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the AIR sheet and loads after the purse theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets).not.toContain('./css/user-settings/UserSettingsView.css');
        expect(stylesheets.indexOf('./css/theme/FlatUserSettings.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatPurse.css'));
    });

    it('scopes every rule under the user settings window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/:where\((?:[^()]|\([^()]*\))*\)/g, ':where()')
            .split('}')
            .map((block) => block.split('{')[0].trim())
            .filter((selector) => selector && !selector.startsWith('@'))
            .flatMap((selector) => selector.split(',').map((part) => part.trim()));

        expect(selectors.length).toBeGreaterThan(30);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-(card-shell\.nitro-)?user-settings/);
    });

    it('opens from the cog with no intermediate menu, and lands on the tab named in the link', () => {
        expect(purse).toContain("CreateLinkEvent('user-settings/toggle')");
        expect(purse).not.toContain('purse-arc__menu');
        expect(purse).not.toContain('settingsMenuOpen');
        expect(view).toContain("export const USER_SETTINGS_TABS: UserSettingsTab[] = ['audio', 'chat', 'other', 'privacy'];");
        expect(view).toContain('if (parts[2] && isUserSettingsTab(parts[2])) setCurrentTab(parts[2]);');
    });

    it('is a NitroCard with the cog brand header and four pill tabs', () => {
        expect(view).toContain('<NitroCardView className="nitro-user-settings min-w-0 w-[380px]" isResizable={false} uniqueKey="user-settings">');
        expect(view).not.toContain('DraggableWindow');
        expect(view).not.toContain('air-settings');
        expect(view).toContain('<PurseArcIcon icon="settings" size={26} />');
        expect(view).toContain('className="nitro-user-settings__brand-subtitle"');
        expect(view).toContain("className={`nitro-user-settings__tab${currentTab === tab ? ' is-active' : ''}`}");
        expect(rule('.nitro-user-settings__tabs')).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))');
        expect(rule('.nitro-user-settings__tab.is-active')).toContain('background: var(--ui-accent)');
        expect(rule('.nitro-user-settings .nitro-card-header-shell')).toContain('min-height: var(--user-settings-header-h) !important');
    });

    it('keeps the native check glyph on the accent and draws the volume track from the value', () => {
        expect(rule('.nitro-user-settings :where(input[type="checkbox"], input[type="radio"])')).toContain('accent-color: var(--ui-accent)');
        expect(rule('.nitro-user-settings :where(input[type="checkbox"], input[type="radio"])')).not.toContain('background');
        expect(rule('.nitro-user-settings__check')).toContain('border-radius: var(--user-settings-radius)');
        expect(volumeRow).toContain("style={{ '--range-fill': `${value}%` } as CSSProperties}");
        expect(rule('.nitro-user-settings__range')).toContain('var(--range-fill, 0%)');
        expect(rule('.nitro-user-settings__range::-webkit-slider-thumb')).toContain('border-radius: 50%');
    });

    it('sends avatar, account, translate and discord out as a 2x2 pill grid and closes', () => {
        expect(view).toContain("onClick={() => openLink('avatar-editor/show')}");
        expect(view).toContain("onClick={() => openLink('user-account-settings/show')}");
        expect(view).toContain("onClick={() => openLink('translation-settings/toggle')}");
        expect(view).toContain("onClick={() => openLink('discord-settings/toggle')}");
        expect(rule('.nitro-user-settings__links')).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
        expect(rule('.nitro-user-settings__pill')).toContain('border-radius: var(--ui-radius-pill)');
    });

    it('keeps a definite height on laptop viewports so the flex content cannot collapse', () => {
        const small = css.match(/@media \(max-width: 520px\), \(max-height: 600px\) \{\n\s+\.nitro-card-shell\.nitro-user-settings \{([^}]+)\}/)?.[1] ?? '';

        expect(small).toContain('height: min(560px, calc(100vh - 24px))');
        expect(rule('.nitro-user-settings .nitro-user-settings__content')).toContain('flex: 1 1 0');
    });
});
