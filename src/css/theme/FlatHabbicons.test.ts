import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Habbicons in the flat skin: no button of their own on the chat bar, they open
 * from the emoji bubble (two pills); picker and Collection window are drawn with
 * the theme variables and the ui-* primitives, never with fixed colours.
 */
describe('flat habbicons', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatHabbicons.css');
    const chrome = read('src/css/theme/FlatChrome.css');
    const entry = read('src/index.tsx');
    const chatInput = read('src/components/room/widgets/chat-input/ChatInputView.tsx');
    const rule = (selector: string, sheet = css) => sheet.match(new RegExp(`\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the AIR sheet with one scoped sheet loaded after the chat bar chrome', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatHabbicons.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatForms.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatChrome.css'));
        expect(stylesheets).not.toContain('./css/chat/ChatInputHabbiconSelectorView.css');
        expect(existsSync(join(process.cwd(), 'src/css/chat/ChatInputHabbiconSelectorView.css'))).toBe(false);
    });

    it('touches nothing outside the emoji bubble and the Collection window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter(Boolean);

        expect(selectors.length).toBeGreaterThan(25);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.(swf-chat-emoji-menu|habbicon-hub-window)[ .]/);
    });

    it('takes every colour from the theme', () => {
        const body = css.replace(/\/\*[\s\S]*?\*\//g, '');

        expect(body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(body).not.toMatch(/\brgba?\(/);
        expect(body).not.toContain('border-image');
        expect(rule('.habbicon-hub-window .habbicon-hub-window__popup')).toContain('background: var(--ui-glass);');
    });

    it('keeps the bubble inside a short viewport once the pills are on top, with the other chat bar popovers', () => {
        expect(css).not.toMatch(/calc\(100d?v[wh]/);
        expect(rule('.swf-chat-emoji-menu', chrome)).toContain('--swf-chat-picker-h: min(380px, calc(100vh - 188px));');
        expect(rule('.swf-chat-emoji-menu.is-tabbed em-emoji-picker', chrome)).toContain('height: var(--swf-chat-picker-h);');
        expect(rule('.swf-chat-emoji-menu .swf-chat-habbicons', chrome)).toContain('height: var(--swf-chat-picker-h);');
        expect(rule('.swf-chat-emoji-menu', chrome)).toContain('--swf-chat-picker-w: min(340px, calc(100vw - 24px));');
        expect(rule('.swf-chat-emoji-menu.is-tabbed em-emoji-picker', chrome)).toContain('width: var(--swf-chat-picker-w);');
        expect(rule('.swf-chat-emoji-menu .swf-chat-habbicons', chrome)).toContain('width: var(--swf-chat-picker-w);');
    });

    it('leaves a single round button for both on the chat bar', () => {
        expect(chatInput).toContain('<ChatInputEmojiSelectorView addChatEmoji={addChatEmoji} />');
        expect(chatInput).not.toContain('ChatInputHabbiconSelectorView');
        for (const sheet of ['src/css/theme/FlatChrome.css', 'src/css/room/RoomWidgets.css']) expect(read(sheet), sheet).not.toContain('habbicon-chat-trigger');
    });
});
