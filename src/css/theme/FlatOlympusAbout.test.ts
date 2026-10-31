import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The :olympus window is the client's credits page: it has to be reached from
 * the old :about / :info commands too, wear the Olympus logo instead of the
 * Nitro one, and describe what the UI adds in text that lives in UITexts.
 */
describe('flat olympus about window', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatOlympusAbout.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/notification-center/views/alert-layouts/NitroSystemAlertView.tsx');
    const chat = read('src/hooks/rooms/widgets/useChatInputActions.ts');
    const legacyCss = read('src/css/notification/NotificationCenterView.css');
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the sheet that sizes the system alert', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatOlympusAbout.css')).toBeGreaterThan(stylesheets.indexOf('./css/notification/NotificationCenterView.css'));
    });

    it('answers :olympus, :about and :info with the same window and drops :nitro', () => {
        const block = chat.slice(chat.indexOf("case ':client':"), chat.indexOf('showNitroAlert();'));

        expect(block).toContain("case ':olympus':");
        expect(block).toContain("case ':about':");
        expect(block).toContain("case ':info':");
        expect(chat).not.toContain("case ':nitro':");
        expect(chat).not.toContain("case ':billsonnn':");
    });

    it('shows the Olympus logo and the feature list, with the base named once in the credits', () => {
        expect(view).toContain("title = 'Olympus'");
        expect(view).toContain('{OLYMPUS_CREDITS.line}');
        expect(view).toContain('{OLYMPUS_CREDITS.author}');
        expect(view).toContain('href={OLYMPUS_CREDITS.authorUrl}');
        expect(view).toContain('href={OLYMPUS_CREDITS.orgUrl}');
        expect(view).not.toContain('Olympus UI by MyAres x HABBZ Hotel');
        expect(view).toContain("olympus_logo.png");
        expect(view).toContain('nitro-olympus-about__logo');
        expect(view).toContain("LocalizeText(`olympus.about.feature.${key}`)");
        expect(view).toContain("LocalizeText('olympus.about.credits')");
        expect(view).toContain("LocalizeText('olympus.about.footer')");
        // The base is named once, in the credits line: no version stamps, no repo button.
        expect(view).not.toContain('GetUIVersion');
        expect(view).not.toContain('GetRendererVersion');
        expect(view).not.toContain('Octane Git');
        expect(view).not.toContain('alertView_nitro-coolui-logo');
        expect(view).not.toContain('Discord');
        expect(legacyCss).not.toContain('alertView_nitro-coolui-logo');
    });

    it('draws the list as a milky card with accent bullets and the version as the active pill', () => {
        expect(rule('.nitro-alert.nitro-olympus-about')).toContain('width: 400px');
        expect(rule('.nitro-olympus-about__logo')).toContain('width: 320px');
        expect(rule('.nitro-olympus-about__features')).toContain('box-shadow: inset 0 0 0 1.5px var(--ui-window-ring)');
        expect(rule('.nitro-olympus-about__feature::before')).toContain('background: var(--ui-accent)');
        expect(rule('.nitro-olympus-about__version')).toContain('background: var(--ui-pill-active-fill)');
        expect(rule('.nitro-olympus-about__footer')).toContain('background: var(--ui-pill-fill)');
    });

    it('centres the alert title between symmetric margins', () => {
        const skin = read('src/css/theme/FlatSkin.css');

        expect(skin.match(/\.nitro-alert \.nitro-card-header-shell \{([^}]+)\}/)?.[1]).toContain('padding: 0 52px');
    });

    it('touches nothing outside the about window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        for (const selector of selectors) expect(selector).toContain('nitro-olympus-about');
    });
});
