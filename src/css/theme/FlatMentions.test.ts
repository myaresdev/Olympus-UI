import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The Mentions window (bell in the purse) is drawn like the friends dock: pill
 * search and filter tabs, one pane card per mention with a round head and the
 * type badge on it, an accent left edge while unread, a pane card as empty state.
 * The mention toast follows the same grammar inside the stock glass bubble.
 */
describe('flat mentions window', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatMentions.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/mentions/MentionsView.tsx');
    const row = read('src/components/mentions/MentionRowView.tsx');
    const toast = read('src/components/notification-center/views/bubble-layouts/NotificationMentionBubbleView.tsx');
    const toastsCss = read('src/css/mentions/MentionToasts.css');
    const main = read('src/components/MainView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the AIR mentions sheet with one scoped sheet loaded after the theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatMentions.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatSkin.css'));
        expect(stylesheets).not.toContain('./css/mentions/MentionsPanel.css');
        expect(existsSync(join(process.cwd(), 'src/css/mentions/MentionsPanel.css'))).toBe(false);
    });

    it('touches nothing outside the mentions window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter(Boolean);

        expect(selectors.length).toBeGreaterThan(30);
        for (const selector of selectors) expect(selector, selector).toMatch(/^((\.nitro-card-shell)?\.mentions-window|(\.nitro-swf-notification-bubble)?\.mention-toast)/);
    });

    it('marks all read only from its own accent pill, never on opening', () => {
        expect(view).toContain('<button type="button" className="mentions-markall" onClick={onMarkAll}>');
        expect(view).not.toContain('<Button');
        expect(rule('.mentions-window .mentions-markall')).toContain('border-radius: var(--ui-radius-pill);');
        expect(rule('.mentions-window .mentions-markall')).toContain('background-image: var(--ui-pill-active-fill);');
        expect(main).not.toContain('MarkMentionsReadComposer');
        expect(main).not.toContain('markAllRead');
        expect(main).toContain('setMentionsVisible((prevValue) => !prevValue);');
    });

    it('draws the toast inside the stock glass bubble with the window grammar', () => {
        expect(toast).toContain("classNames={['mention-toast', 'cursor-pointer']}");
        expect(toast).not.toContain('variant="white"');
        expect(toast).not.toContain('w-[330px]');
        expect(toast).toContain('compactHead compactHeadSize={36} compactHeadPadding={0}');
        expect(toast).toContain('<div className="mention-toast-meta">');
        expect(rule('.mention-toast .mention-toast-meta')).toContain('display: flex;');
        expect(toast).toContain('className="mention-toast-btn" onClick={(event) => act(event, goto)}');
        expect(toast).toContain('className="mention-toast-link" onClick={(event) => act(event, open)}');
        expect(toastsCss).not.toContain('.mention-toast');
        expect(rule('.nitro-swf-notification-bubble.mention-toast')).not.toContain('width:');
        expect(rule('.mention-toast .mention-toast-avatar')).toContain('border-radius: var(--ui-radius-pill);');
        expect(rule('.mention-toast .mention-toast-chip.is-room')).toContain('background: var(--ui-accent);');
        expect(rule('.mention-toast .mention-toast-message')).toContain('color: var(--ui-text);');
        expect(rule('.mention-toast .mention-toast-actions')).toContain('flex-direction: column;');
        expect(rule('.nitro-swf-notification-bubble.mention-toast .mention-toast-btn')).toContain('height: var(--room-card-pill-h);');
        expect(rule('.nitro-swf-notification-bubble.mention-toast .mention-toast-link')).toContain('background: none !important;');
        expect(rule('.nitro-swf-notification-bubble.mention-toast .mention-toast-dismiss')).toContain('background: var(--ui-surface) !important;');
    });

    it('sizes the card from the sheet, not from a tailwind width', () => {
        expect(view).toContain('className="mentions-window min-w-0 has-classic-scrollbar"');
        expect(rule('.nitro-card-shell.mentions-window')).toContain('width: 400px;');
        expect(rule('.nitro-card-shell.mentions-window')).toContain('font-family: var(--ui-font);');
    });

    it('draws the search field and the filters as the shared pills', () => {
        expect(rule('.mentions-window .mentions-search input')).toContain('border-radius: var(--ui-radius-pill);');
        expect(rule('.mentions-window .mentions-search input')).toContain('background: var(--ui-surface);');
        expect(rule('.mentions-window .mentions-search input:focus')).toContain('box-shadow: 0 0 0 3px var(--ui-accent-soft);');
        expect(rule('.mentions-window .mentions-filter')).toContain('background: var(--ui-pill-fill);');
        expect(rule('.mentions-window .mentions-filter')).toContain('box-shadow: var(--ui-pill-glow), var(--ui-pill-lift);');
        expect(rule('.mentions-window .mentions-filter.is-active')).toContain('background-image: var(--ui-pill-active-fill);');
        expect(rule('.mentions-window .mentions-filter.is-active')).toContain('color: var(--ui-accent-text);');
        expect(rule('.mentions-window .mentions-refresh')).toContain('border-radius: var(--ui-radius-pill);');
    });

    it('lays every mention out as a pane card with a round head and the type badge on it', () => {
        expect(rule('.mentions-window .mention-row')).toContain('background: var(--ui-pane-strong);');
        expect(rule('.mentions-window .mention-row')).toContain('border-radius: var(--ui-radius-card);');
        expect(rule('.mentions-window .mention-row')).toContain('border-left: 4px solid transparent;');
        expect(rule('.mentions-window .mention-row.is-unread')).toContain('border-left-color: var(--ui-accent);');
        expect(rule('.mentions-window .mention-row-unread-dot')).toContain('display: none;');
        expect(row).toContain('compactHead compactHeadSize={40} compactHeadPadding={0}');
        expect(rule('.mentions-window .mention-row-avatar')).toContain('border-radius: var(--ui-radius-pill);');
        expect(rule('.mentions-window .mention-row-avatar .avatar-image')).toContain('width: 40px;');
        expect(rule('.mentions-window .mention-row-type.is-direct')).toContain('background: var(--ui-primary);');
        expect(rule('.mentions-window .mention-row-type.is-room')).toContain('background: var(--ui-accent);');
        expect(rule('.mentions-window .mention-row-action.is-remove:hover')).toContain('background: var(--ui-danger);');
    });

    it('shows the empty state as a pane card', () => {
        expect(rule('.mentions-window .mentions-empty')).toContain('background: var(--ui-pane);');
        expect(rule('.mentions-window .mentions-empty-glyph')).toContain('background: var(--ui-accent-soft);');
    });
});
