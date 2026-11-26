import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The :command and @mention popovers over the chat bar are glass cards like the
 * bar itself, sized from the viewport so they stay a strip on laptop screens.
 */
describe('flat chat input popovers', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/chat/ChatInputMentionSelectorView.css');
    const command = read('src/components/room/widgets/chat-input/ChatInputCommandSelectorView.tsx');
    const mention = read('src/components/room/widgets/chat-input/ChatInputMentionSelectorView.tsx');
    const block = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('drops the Habbo cardstock, pixel fonts and classic scrollbar', () => {
        expect(css).not.toMatch(/Volter|UbuntuCondensed|image-rendering: pixelated|#f2f2eb|#2f8d4a|#30728c|text-shadow/);
        expect(command).not.toContain('has-classic-scrollbar');
        expect(mention).not.toContain('has-classic-scrollbar');
    });

    it('shares the chat bar glass and theme tokens', () => {
        const shell = block('.chat-input-command-popover,\n.chat-input-mention-popover');

        expect(shell).toContain('background: var(--ui-glass)');
        expect(shell).toContain('border-radius: var(--ui-radius-card)');
        expect(shell).toContain('font-family: var(--ui-font)');
        expect(shell).toContain('width: 100%;');
        expect(css).not.toContain('420px');
        expect(block('.chat-input-command-row.is-selected,\n.chat-input-mention-row.is-selected')).toContain('background-image: var(--ui-pill-active-fill)');
        expect(block('.chat-input-command-chip.is-selected')).toContain('background-image: var(--ui-pill-active-fill)');
        expect(command).toContain("className={chipClass}");
    });

    it('sizes the list from the viewport and shrinks on laptop heights', () => {
        expect(block('.chat-input-command-popover,\n.chat-input-mention-popover')).toContain('--chat-popover-list-h: min(224px, 32vh)');
        expect(block('.chat-input-command-popover-list,\n.chat-input-mention-popover-list')).toContain('max-height: var(--chat-popover-list-h)');
        expect(css).toMatch(/@media \(max-height: 760px\) \{[\s\S]*--chat-popover-list-h: min\(180px, 28vh\);[\s\S]*\.chat-input-mention-row-body \{\n\s+flex-direction: row;/);
        expect(css).not.toContain('display: none');
    });

    it('speaks Italian in the captions and kind chips', () => {
        expect(command).toContain("<span>{localizeWithFallback('chat.input.commands.title', 'Comandi')}</span>");
        expect(command).toContain('Scrivi per filtrare');
        expect(mention).toContain("<span>{localizeWithFallback('mentions.tab.title', 'Menzioni')}</span>");
        expect(mention).toContain("suggestion.kind === 'alias' ? localizeWithFallback('mentions.kind.alias', 'Tutti') : localizeWithFallback('mentions.kind.user', 'Utente')");
    });
});
