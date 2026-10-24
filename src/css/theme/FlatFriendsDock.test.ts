import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The right rail's AIR friend tabs become a round friends button with an
 * online (green) and alerts (red) counter; its panel slides in from the right
 * above the dock with the room / online / all tabs of the mockup.
 */
describe('flat friends dock', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatFriendsDock.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/friends/views/friends-dock/FriendsDockView.tsx');
    const row = read('src/components/friends/views/friends-dock/FriendsDockFriendRow.tsx');
    const friendsView = read('src/components/friends/FriendsView.tsx');
    const toolbar = read('src/components/toolbar/ToolbarView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the theme tokens and the AIR friends sheet', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatFriendsDock.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/friends/FriendsView.css'));
    });

    it('touches nothing outside the friends dock', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter(Boolean);

        expect(selectors.length).toBeGreaterThan(20);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.friends-dock/);
    });

    it('replaces the AIR friend tabs in the dock portal with the round button', () => {
        expect(friendsView).toContain("import { FriendsDockView } from './views/friends-dock/FriendsDockView';");
        expect(friendsView).toContain('createPortal(<FriendsDockView />, portalTarget)');
        expect(friendsView).not.toContain('FriendBarView');
        expect(toolbar).toContain('id="toolbar-friend-bar-container-desktop"');
    });

    it('leaves the sphere as the only thing on the right side of the bar', () => {
        const rightDock = toolbar.slice(toolbar.indexOf('ref={ rightDockRef }'), toolbar.indexOf('toolbar-friend-bar-container-desktop'));

        expect(rightDock).not.toContain('tb-open-shell-right');
        expect(rightDock).not.toContain('icon="friendall"');
        expect(rightDock).not.toContain('icon="friendsearch"');
        expect(rightDock).not.toContain('icon="message"');
        expect(rightDock).not.toContain('icon="mentions"');
        expect(toolbar).not.toContain('tb-collapse pointer-events-auto');
        expect(toolbar).not.toContain('rightCollapsed');
    });

    it('shows the online and alert counters on the round button', () => {
        expect(view).toContain('className="friends-dock__toggle"');
        expect(view).toContain('{onlineCount > 0 && <span className="friends-dock__badge friends-dock__badge--online">{onlineCount}</span>}');
        expect(view).toContain('{alertCount > 0 && <span className="friends-dock__badge friends-dock__badge--alert">{alertCount}</span>}');
        expect(view).toContain('countPendingAlerts(requests.length, unreadThreadCount)');
        expect(rule('.friends-dock__toggle .friends-dock__badge--online')).toContain('background: var(--ui-success);');
        expect(rule('.friends-dock__toggle .friends-dock__badge--alert')).toContain('background: var(--ui-danger);');
        expect(rule('.friends-dock__toggle')).toContain('border-radius: var(--ui-radius-pill);');
        expect(rule('.friends-dock__toggle')).toContain('width: var(--friends-dock-sphere-size);');
        expect(css).not.toContain('--friends-dock-sphere-size: ');
        expect(rule('.friends-dock__toggle')).toContain('background: var(--ui-surface);');
        expect(rule('.friends-dock__toggle')).toContain('box-shadow: var(--ui-shadow-card);');
    });

    it('draws the sphere face with the pixel-art chat-bubbles icon', () => {
        expect(view).toContain("import friendSphereIcon from '../../../../assets/images/friends/friend-sphere.png';");
        expect(view).toContain('<img className="friends-dock__toggle-icon" src={ friendSphereIcon } alt="" draggable={ false } />');
        expect(view).not.toContain('<FaUsers className="friends-dock__toggle-icon" />');
        expect(rule('.friends-dock__toggle-icon')).toContain('image-rendering: pixelated;');
        expect(rule('.friends-dock__toggle-icon')).toContain('height: auto;');
    });

    it('keeps the sphere outside the open drawer, linked by the footer tongue', () => {
        expect(view).toContain('className="friends-dock__toggle friends-dock__panel-sphere"');
        expect(view.match(/<SphereFace onlineCount=\{onlineCount\} alertCount=\{alertCount\} \/>/g)).toHaveLength(2);
        expect(view).not.toContain('getBoundingClientRect');
        expect(rule('.friends-dock.is-open > .friends-dock__toggle')).toContain('visibility: hidden;');
        // Centred on the tongue reach, which equals the fillet radius: the disc meets the
        // fillets where they end, with a matching horizontal tangent.
        expect(rule('.friends-dock__panel-sphere')).toContain('left: calc(-1 * var(--friends-dock-tongue-reach) - var(--friends-dock-sphere-size) / 2);');
        expect(css).toContain('--friends-dock-tongue-reach: var(--friends-dock-tongue-lift);');
        expect(rule('.friends-dock__panel-sphere')).toContain('bottom: var(--friends-dock-tongue-lift);');
        expect(rule('.friends-dock__panel')).toContain('overflow: visible;');
        expect(view).not.toContain('friends-dock__tongue');
        expect(rule('.friends-dock__panel')).not.toContain('backdrop-filter');
        expect(rule('.friends-dock__panel::before')).toContain('left: calc(-1 * var(--friends-dock-tongue-reach));');
        expect(rule('.friends-dock__panel::before')).toContain('backdrop-filter: var(--ui-window-blur);');
        expect(rule('.friends-dock__panel::before')).toContain('z-index: -1;');
        expect(rule('.friends-dock__panel::before').match(/radial-gradient\(circle at 0 (?:0|100%), transparent/g)).toHaveLength(4);
        expect(rule('.friends-dock__panel::before').match(/circle at 100% 100%, #000/g)).toHaveLength(2);
        expect(rule('.friends-dock__panel::before')).toContain('0 calc(100% - var(--friends-dock-tongue-lift)),');
        expect(rule('.friends-dock__panel::after')).toContain('clip-path: polygon(');
    });

    it('glues the drawer to the right and bottom screen edges', () => {
        expect(view).toContain("initial={{ x: '100%', opacity: 0 }}");
        expect(view).toContain('animate={{ x: 0, opacity: 1 }}');
        expect(view).toContain("exit={{ x: '100%', opacity: 0 }}");
        expect(view).toContain(', document.body)}');
        expect(view).not.toContain('style={{ right:');
        expect(rule('.friends-dock__panel')).toContain('position: fixed;');
        expect(rule('.friends-dock__panel')).toContain('right: 0;');
        expect(rule('.friends-dock__panel')).toContain('bottom: 0;');
        expect(rule('.friends-dock__panel')).toContain('border-radius: var(--ui-window-radius) 0 0 0;');
        expect(rule('.friends-dock__panel::before')).toContain('background: var(--ui-window-fill);');
    });

    it('offers the room, online and all tabs plus search and requests', () => {
        for (const tab of ["setTab('room')", "setTab('online')", "setTab('all')", "setTab('requests')"]) expect(view).toContain(tab);
        expect(view).toContain('SendMessageComposer(new HabboSearchComposer(value));');
        expect(view).toContain('splitFriendsByPresence(onlineFriends, isFriendInCurrentRoom)');
        expect(view).toContain('session.userDataManager.getUserData(friendId)');
        expect(view).toContain('requestResponse(request.id, true)');
        expect(view).toContain('SendMessageComposer(new FindNewFriendsMessageComposer())');
    });

    it('gives every friend row message, follow and invite actions', () => {
        expect(row).toContain('OpenMessengerChat(friend.id)');
        expect(row).toContain('followFriend(friend)');
        expect(row).toContain('onInvite(friend)');
        expect(row).toContain('figure={resolveAvatarFigure(friend.figure, friend.gender)}');
        expect(view).toContain('new SendRoomInviteComposer(message, [inviteFriend.id])');
    });

    it('closes on outside click and Escape', () => {
        expect(view).toContain("document.addEventListener('mousedown', onPointerDown);");
        expect(view).toContain("if (event.key === 'Escape') setIsOpen(false);");
    });
});
