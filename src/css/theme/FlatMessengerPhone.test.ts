import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The private chat is drawn in the same pear phone as the camera: the shell
 * (keys, lens, status bar, ring) comes from PearPhoneShell and CameraWidget.css,
 * this sheet owns the screen. The neck holds title and search, the chat list or
 * the open conversation fills the belly and the base holds the camera-style round
 * close next to the compose pill. Accents are the theme yellows, never a primary blue.
 */
describe('flat messenger phone', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatMessengerPhone.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/friends/views/messenger/FriendsMessengerView.tsx');
    const shell = read('src/common/phone/PearPhoneShell.tsx');
    const camera = read('src/components/camera/views/CameraWidgetCaptureView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('replaces the Illumina messenger sheet with one scoped sheet loaded after the theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatMessengerPhone.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/camera/CameraWidget.css'));
        expect(existsSync(join(process.cwd(), 'src/components/friends/views/messenger/FriendsMessengerView.css'))).toBe(false);
        expect(view).not.toContain('FriendsMessengerView.css');
    });

    it('touches nothing outside the messenger phone', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter(Boolean);

        expect(selectors.length).toBeGreaterThan(40);
        for (const selector of selectors) {
            expect(selector, selector).toMatch(/^\.nitro-(messenger-phone|camera-phone__body--messenger)/);
        }
    });

    it('shares the pear shell with the camera instead of copying it', () => {
        expect(shell).toContain('className="nitro-camera-phone__shell"');
        expect(shell).toContain('className="nitro-camera-phone__ring"');
        expect(shell).toContain('nitro-camera-phone__body nitro-camera-phone__body--${variant} drag-handler');
        expect(shell).toContain('useId()');
        expect(camera).toContain('<PearPhoneShell phoneRef={phoneRef} zoom={zoom} variant={bodyVariant} onHome={onHome}>');
        expect(camera).not.toContain('nitro-camera-phone__ring');
        expect(view).toContain(
            '<PearPhoneShell phoneRef={phoneRef} zoom={zoom} variant="messenger" className="nitro-messenger-phone" onHome={() => openPearPhoneApp(\'home\')}>'
        );
        expect(view).toContain('useWindowFitZoom(phoneRef, isVisible)');
        expect(view).not.toContain('nitro-camera-phone__home');
        expect(view).toContain("onHome={() => openPearPhoneApp('home')}");
        expect(shell).toContain('<button type="button" className="nitro-camera-phone__home"');
    });

    it('lights the screen like the camera roll', () => {
        const body = rule('.nitro-camera-phone__body--messenger');

        expect(body).toContain('color: var(--ui-text, #101828)');
        expect(body).toContain('background: var(--ui-surface, #ffffff)');
        expect(rule('.nitro-camera-phone__body--messenger .nitro-camera-phone__lens')).toContain('var(--ui-surface, #ffffff)');
    });

    it('is named after the hotel and has one close only, the round one of the camera, in the base', () => {
        expect(view).toContain('className="nitro-camera-phone__header nitro-messenger-phone__header"');
        expect(view).toContain("localizeWithFallback('messenger.phone.title', HotelAppName('messenger'))");
        expect(view).toContain('className="nitro-camera-phone__round nitro-messenger-phone__close"');
        expect(view).not.toContain('nitro-camera-phone__back');
        expect(view).not.toContain('closeThread');
        expect(view.match(/<PearPhoneIcons\.Close \/>/g)).toHaveLength(2); // window close + search clear
        expect(rule('.nitro-messenger-phone__header')).toContain('justify-content: center');

        // The pear leans: the neck axis is where the camera centres its title, not the box centre.
        const cameraCss = read('src/css/camera/CameraWidget.css');
        const cameraTitle = cameraCss.match(/\n\.nitro-camera-phone__title \{([^}]+)\}/)[1];
        const header = rule('.nitro-messenger-phone__header');

        for (const edge of ['left: 100px', 'right: 190px']) {
            expect(header).toContain(edge);
            expect(cameraTitle).toContain(edge);
        }

        const bottom = rule('.nitro-messenger-phone__bottom');
        const cameraControls = cameraCss.match(/\n\.nitro-camera-phone__controls \{([^}]+)\}/)[1];
        const px = (block: string, property: string) => Number(block.match(new RegExp(`${property}: (\\d+)px`))[1]);

        for (const edge of ['right: 106px', 'left: 106px']) {
            expect(bottom).toContain(edge);
            expect(cameraControls).toContain(edge);
        }
        // same vertical centre as the camera's control band, where the base is still wide enough
        expect(px(bottom, 'bottom') + px(bottom, 'height') / 2).toBe(px(cameraControls, 'bottom') + px(cameraControls, 'height') / 2);
        expect(rule('.nitro-messenger-phone__close')).toContain('flex: 0 0 auto');
        expect(rule('.nitro-camera-phone__body--messenger .nitro-camera-phone__round:hover')).toContain('var(--ui-surface-hover');
    });

    it('searches friends and messages from a pill in the neck', () => {
        expect(view).toContain('className="nitro-messenger-phone__search"');
        expect(view).toContain('<PearPhoneIcons.Search />');
        expect(view).toContain("localizeWithFallback('messenger.search.placeholder', 'Cerca un amico o un messaggio')");
        expect(view).toContain('<FriendsMessengerThreadView thread={activeThread} filter={searchQuery} onDeleteMessage={deleteMessage} />');
        expect(view).toContain('thread.participant.name.toLowerCase().includes(searchQuery)');
        expect(view).toContain('groupMatchesSearch(group, searchQuery)');

        const search = rule('.nitro-messenger-phone__search');

        expect(search).toContain('top: 136px');
        expect(search).toContain('border-radius: var(--ui-radius-pill, 999px)');
        expect(rule('.nitro-messenger-phone__search:focus-within')).toContain('var(--ui-accent, #ffc638)');
        expect(css).not.toContain('--ui-primary');
    });

    it('opens on a chat list under a yellow new-chat pill instead of a strip of heads', () => {
        const toolbar = rule('.nitro-messenger-phone__toolbar');

        expect(toolbar).toContain('top: 196px');
        expect(toolbar).toContain('left: 76px');
        expect(toolbar).toContain('right: 128px');
        expect(view).not.toContain('nitro-messenger-phone__tab');
        expect(view).not.toContain('nitro-messenger-phone__strip');
        expect(view).toContain('compactHeadSize={size}');
        expect(view).toContain('<PearPhoneIcons.Pencil />');
        expect(view).toContain('.sort((a, b) => threadSortKey(b) - threadSortKey(a))');
        expect(rule('.nitro-messenger-phone__new-chat')).toContain('var(--ui-pill-active-fill');
        expect(rule('.nitro-messenger-phone__list')).toContain('overflow-y: auto');
        expect(rule('.nitro-messenger-phone__row')).toContain('height: 60px');
        expect(rule('.nitro-messenger-phone__row')).toContain('var(--ui-pane-strong, rgba(238, 242, 250, .96))');
        expect(rule('.nitro-messenger-phone__row:hover')).toContain('var(--ui-accent-soft-light, #fffbe6)');
        expect(rule('.nitro-messenger-phone__row--unread')).toContain('var(--ui-accent, #ffc638)');
        expect(rule('.nitro-messenger-phone__list')).toContain('right: 92px');
        expect(rule('.nitro-messenger-phone__badge')).toContain('var(--ui-accent, #ffc638)');
        expect(rule('.nitro-messenger-phone__presence')).toContain('var(--ui-success, #12b76a)');
    });

    it('scrolls the list and the chat with a thin mobile-style thumb instead of the classic rail', () => {
        const panes = css.match(/\n\.nitro-messenger-phone__list,\n\.nitro-messenger-phone__messages \{([^}]+)\}/)?.[1] ?? '';

        expect(view).toContain('className="nitro-messenger-phone__list has-classic-scrollbar"');
        expect(view).toContain('className="nitro-messenger-phone__messages has-classic-scrollbar"');
        expect(panes).toContain('--flat-scrollbar-size: 4px');
        expect(panes).toContain('--flat-scrollbar-rail: transparent');
        expect(panes).toContain('--flat-scrollbar-thumb-inset: 0px');
        expect(panes).toContain('--flat-scrollbar-thumb: color-mix(in srgb, var(--ui-ink, #101828) 18%, transparent)');
        expect(panes).toContain('--flat-scrollbar-thumb-hover: var(--ui-accent-border, #e8ab13)');
        expect(css.match(/\n\.nitro-messenger-phone__list:hover,\n\.nitro-messenger-phone__messages:hover \{([^}]+)\}/)?.[1]).toContain('38%');
        expect(css).toContain('.nitro-messenger-phone .nitro-messenger-phone__list::-webkit-scrollbar-thumb:vertical:hover');
        expect(css).not.toContain('::-webkit-scrollbar {');
    });

    it('returns from a conversation to the list with a back arrow in the compact header', () => {
        expect(view).toContain('<PearPhoneIcons.Chevron />');
        expect(view).toContain('onClick={backToList}');
        expect(view).not.toContain('nitro-messenger-phone__typing');
        expect(rule('.nitro-messenger-phone__thread')).toContain('top: 196px');
        expect(rule('.nitro-messenger-phone__thread-status--typing')).toContain('var(--ui-accent-border, #e8ab13)');
    });

    it('turns the thread actions into round icon buttons', () => {
        expect(view).toContain('<PearPhoneIcons.Follow />');
        expect(view).toContain('<PearPhoneIcons.User />');
        expect(view).toContain('<PearPhoneIcons.Flag />');
        expect(view).not.toContain('FaTimes');

        const action = rule('.nitro-messenger-phone__action');

        expect(action).toContain('width: 28px');
        expect(action).toContain('border-radius: var(--ui-radius-pill, 999px)');
        expect(rule('.nitro-messenger-phone__action--danger')).toContain('var(--ui-danger, #d92d20)');
    });

    it('lays the bubbles out like a phone chat, mine on the right', () => {
        const messages = rule('.nitro-messenger-phone__messages');

        expect(messages).toContain('top: 254px');
        expect(messages).toContain('right: 72px');
        expect(messages).toContain('bottom: 114px');
        expect(messages).not.toContain('background');
        expect(messages).toContain('overflow-y: auto');
        expect(rule('.nitro-messenger-phone .messenger-message-row')).toContain('flex-direction: row-reverse');
        expect(rule('.nitro-messenger-phone .messenger-message-row.own')).toContain('justify-content: flex-start');
        expect(rule('.nitro-messenger-phone .messenger-message-bubble')).toContain('var(--ui-pane-strong, rgba(238, 242, 250, .96))');
        // solid accent, not the soft wash: in dark mode the wash was unreadable under the brown accent text
        expect(rule('.nitro-messenger-phone .messenger-message-row.own .messenger-message-bubble')).toContain('var(--ui-accent, #ffc638)');
        expect(rule('.nitro-messenger-phone .message-avatar .avatar-image')).toContain('position: relative');
        expect(css).not.toContain('chat-bubble-frame.svg');
        expect(css).not.toContain('border-image');
    });

    it('shows WhatsApp ticks under my bubbles, yellow once read', () => {
        const group = read('src/components/friends/views/messenger/messenger-thread/FriendsMessengerThreadGroup.tsx');

        expect(group).toContain('{own && <MessengerMessageStatusView status={group.chats[group.chats.length - 1].status} />}');
        expect(rule('.nitro-messenger-phone .messenger-status-check.second')).toContain('margin-left: -6px');
        expect(rule('.nitro-messenger-phone .messenger-message-status.read .messenger-status-check')).toContain('var(--ui-accent-border, #e8ab13)');
    });

    it('ends in a compose pill with an icon send button, the only place that does not drag the phone', () => {
        const compose = rule('.nitro-messenger-phone__compose');

        expect(view).toContain('className="nitro-messenger-phone__compose" data-no-drag="true"');
        expect(compose).not.toContain('position: absolute');
        expect(compose).toContain('flex: 1 1 auto');
        expect(compose).toContain('border-radius: var(--ui-radius-pill, 999px)');
        expect(rule('.nitro-messenger-phone__send')).toContain('var(--ui-pill-active-fill');
        expect(rule('.nitro-messenger-phone__compose:focus-within')).toContain('var(--ui-accent, #ffc638)');
        expect(rule('.nitro-messenger-phone__send:disabled')).toContain('opacity: .35');
        expect(view).toContain('<PearPhoneIcons.Send />');
        expect(view).toContain('disabled={!messageText.length}');
        expect(rule('.nitro-messenger-phone .messenger-habbicon-picker')).toContain('bottom: 86px');
    });
});
