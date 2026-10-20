import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The group home-room widget and the notification bubbles stacked on the
 * room's right edge become small sheets of the windows' glass, laid out with
 * flex instead of the SWF pixel coordinates, with the accent pill for their
 * one action. The sheet only overrides the two AIR sheets, which force their
 * values with !important.
 */
describe('flat room cards', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatRoomCards.css');
    const entry = read('src/index.tsx');
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n) *${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';
    const layered = css.match(/@layer utilities \{([\s\S]*?)\n\}/)?.[1] ?? '';

    it('loads after the theme tokens, the rail and the two AIR sheets it overrides', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatRoomCards.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatChrome.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/groups/GroupView.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/notification/NotificationCenterView.css'));
    });

    it('touches only the group widget, the notification bubbles and the room event card', () => {
        const selectors = body
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.length).toBeGreaterThan(0);
        expect(
            selectors.filter((selector) => !/^\.(nitro-(group-room-info|swf-notification-bubble|room-promote)|friend-online-bubble)/.test(selector))
        ).toEqual([]);
    });

    it('draws the room event card as the group card: glass sheet, eyebrow row, milky event chip, two pills side by side', () => {
        const card = rule('.nitro-room-promote');

        expect(card).toContain('width: var(--room-card-w)');
        expect(card).toContain('border-radius: var(--room-card-radius)');
        expect(card).toContain('background: var(--ui-window-fill)');
        expect(card).toContain('box-shadow: var(--room-card-shadow)');
        expect(card).toContain('font-family: var(--ui-font)');
        expect(rule('.nitro-room-promote__eyebrow')).toContain('color: var(--ui-text-muted)');
        expect(rule('.nitro-room-promote__event')).toContain('background: var(--ui-pill-fill)');
        expect(rule('.nitro-room-promote__actions')).toContain('display: flex');
        expect(rule('.nitro-room-promote__action')).toContain('height: var(--room-card-pill-h)');
    });

    it('puts the friend-online head in the same milky disc as the default bubble picture', () => {
        const head = rule('.friend-online-bubble__head');

        expect(head).toContain('width: 40px');
        expect(head).toContain('border-radius: var(--ui-radius-pill)');
        expect(head).toContain('background: var(--ui-pill-fill)');
        expect(rule('.friend-online-bubble__head .avatar-image.compact-head')).toContain('background-size: 40px 40px');
    });

    it('draws both as the windows draw themselves: glass fill, blur, white ring, no border, ink without text shadow', () => {
        for (const selector of ['.nitro-group-room-info', '.nitro-swf-notification-bubble']) {
            const card = rule(selector);

            expect(card).toContain('border: 0 !important');
            expect(card).toContain('border-radius: var(--room-card-radius) !important');
            expect(card).toContain('background: var(--ui-window-fill) !important');
            expect(card).toContain('backdrop-filter: var(--ui-window-blur)');
            expect(card).toContain('box-shadow: var(--room-card-shadow) !important');
            expect(card).toContain('font-family: var(--ui-font)');
            expect(card).not.toContain('var(--ui-surface)');
        }

        expect(rule(':root')).toContain(
            '--room-card-shadow: 0 16px 40px color-mix(in srgb, var(--ui-shadow) 22%, transparent), inset 0 0 0 1.5px var(--ui-window-ring)'
        );
        expect(rule('.nitro-group-room-info__title,\n.nitro-group-room-info .text-white,\n.nitro-group-room-info__group-name')).toContain(
            'text-shadow: none !important'
        );
        expect(rule('.nitro-swf-notification-bubble')).toContain('text-shadow: none');
        expect(body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(body).not.toContain('--ui-primary');
    });

    it('drops the SWF coordinates of the group widget for a flex layout that sizes itself', () => {
        expect(rule('.nitro-group-room-info')).toContain('height: auto !important');
        expect(rule('.nitro-group-room-info')).toContain('width: var(--room-card-w) !important');
        expect(rule('.nitro-group-room-info.is-closed')).toContain('height: auto !important');
        expect(rule('.nitro-group-room-info.is-closed .nitro-group-room-info__content')).toContain('display: none');
        expect(rule('.nitro-group-room-info__contracted')).toContain('display: flex !important');
        expect(rule('.nitro-group-room-info__content')).toContain('flex-direction: column');
        expect(rule('.nitro-group-room-info__main')).toContain('display: flex !important');
        expect(rule('.nitro-group-room-info__main')).toContain('background: var(--ui-pill-fill)');

        const reset = rule(
            '.nitro-group-room-info__base-icon,\n.nitro-group-room-info__title,\n.nitro-group-room-info__toggle,\n.nitro-group-room-info__badge,\n.nitro-group-room-info__group-name,\n.nitro-group-room-info__button-wrap'
        );

        expect(reset).toContain('position: static !important');
        expect(reset).toContain('inset: auto !important');
    });

    it('gives each card the accent pill of the crown and the dock tab for its action, across the card', () => {
        for (const selector of [
            '.nitro-group-room-info .nitro-group-room-info__button',
            '.nitro-swf-notification-bubble .btn,\n.nitro-swf-notification-bubble button'
        ]) {
            const button = rule(selector);

            expect(button).toContain('border: 0 !important');
            expect(button).toContain('border-image: none !important');
            expect(button).toContain('border-radius: var(--ui-radius-pill) !important');
            expect(button).toContain('background: var(--ui-pill-active-fill) !important');
            expect(button).toContain('color: var(--ui-accent-text) !important');
            expect(button).toMatch(/box-shadow: var\(--ui-pill-active-glow\)/);
        }

        expect(rule('.nitro-group-room-info .nitro-group-room-info__button')).toContain('width: 100% !important');
        expect(rule('.nitro-group-room-info .nitro-group-room-info__button:hover')).toContain('background: var(--ui-pill-active-fill) !important');
        expect(rule('.nitro-group-room-info .nitro-group-room-info__button:disabled')).toContain('background: var(--ui-pill-fill) !important');
        expect(rule('.nitro-swf-notification-bubble .justify-end')).toContain('flex-direction: column');
        expect(rule('.nitro-swf-notification-bubble .underline')).toContain('text-align: center');
    });

    it('writes the group button in the utilities layer, where its !important beats rounded-none! and .habbo-btn-primary', () => {
        for (const state of ['', ':hover', ':active', ':disabled']) {
            expect(layered).toContain(`.nitro-group-room-info .nitro-group-room-info__button${state} {`);
        }

        expect(layered).toContain('border-radius: var(--ui-radius-pill) !important');
        expect(body.replace(/@layer utilities \{[\s\S]*?\n\}/, '')).not.toContain('.nitro-group-room-info__button {');
    });
});
