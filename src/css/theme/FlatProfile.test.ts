import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The extended profile becomes the mockup's glass window: the avatar on the
 * lit stage, the name / motto / status chip, the yellow featured badge, three
 * fact chips, pill tabs and a 4-wide badge grid in one glass pane.
 */
describe('flat profile', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatProfile.css');
    const entry = read('src/index.tsx');
    const profileView = read('src/components/user-profile/UserProfileView.tsx');
    const userView = read('src/components/user-profile/UserContainerView.tsx');
    const badgesView = read('src/components/user-profile/BadgesContainerView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the theme tokens and the AIR profile sheet', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const index = stylesheets.indexOf('./css/theme/FlatProfile.css');

        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatTheme.css'));
        expect(index).toBeGreaterThan(stylesheets.indexOf('./css/user-profile/UserProfileView.css'));
    });

    it('touches nothing outside the profile window', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            // A media list is comma separated too: the phone query would split into a second "selector".
            .replace(/@media[^{]*\{/g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector && !selector.startsWith('@'));

        expect(selectors.length).toBeGreaterThan(40);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-extended-profile/);
    });

    it('opens as the wide window of the mockup with the icon beside the title', () => {
        expect(profileView).toContain('className="nitro-extended-profile-window min-w-0 min-h-0 w-[780px] h-[640px]"');
        expect(profileView).not.toMatch(/max-[wh]-\[\d+v[wh]\]/);
        expect(profileView).toContain("import { NitroCard } from '../../layout';");
        expect(read('src/layout/NitroCard.tsx')).toContain('const zoom = useWindowFitZoom(elementRef);');
        expect(read('src/layout/NitroCard.tsx')).toContain("(zoom !== 1) ? 'nitro-card-zoomed' : ''");
        expect(read('src/layout/NitroCard.tsx')).toContain('{children}\n                <div\n                    className="nitro-card-close-button');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-window__content')).toContain('min-height: 0;');
        expect(profileView).toContain('<FaUser className="nitro-extended-profile-window__title-icon" />');
        expect(rule('.nitro-extended-profile-window__title-icon')).toContain('order: -1;');
        expect(rule('.nitro-extended-profile-window .nitro-card-header-shell')).toContain('min-height: var(--profile-header-h) !important;');
        expect(rule('.nitro-extended-profile-window .nitro-card-header-shell .nitro-card-title')).toContain('font-size: 22px !important;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-window__content:not(.profile-card-background)')).toContain('background: transparent;');
    });

    it('puts the avatar on the lit stage beside the facts', () => {
        expect(userView).toContain('className="nitro-extended-profile__hero"');
        expect(userView).toContain('nitro-extended-profile__podium');
        expect(userView).toContain("classNames={['nitro-extended-profile__avatar-image']}");
        expect(rule('.nitro-extended-profile__hero')).toContain('grid-template-columns: var(--profile-stage-w) minmax(0, 1fr);');
        expect(rule('.nitro-extended-profile__hero')).toContain('background: var(--ui-pane);');
        expect(rule('.nitro-extended-profile__hero')).toContain('box-shadow: var(--ui-pane-glow);');
        expect(rule('.nitro-extended-profile__stage.profile-background')).toContain('width: auto;');
        expect(rule('.nitro-extended-profile__avatar-image')).not.toContain('transform: scale');
        expect(rule('.nitro-extended-profile__stage::before')).toContain('clip-path: polygon(40% 0, 60% 0, 96% 100%, 4% 100%);');
        expect(css).toMatch(/\.nitro-extended-profile__stage\.background-0,[\s\S]*?background: none;/);
        expect(rule('.nitro-extended-profile__presence.is-online')).toContain('background: var(--ui-success);');
        expect(rule('.nitro-extended-profile__motto')).toContain('font-style: italic;');
    });

    it('draws the facts and the edit links as chips', () => {
        // Three chips on screen: the third is either the level (when the server sends one) or the achievement score.
        expect(userView.match(/nitro-extended-profile__chip--fact/g)).toHaveLength(4);
        expect(userView.match(/nitro-extended-profile__chip--level/g)).toHaveLength(1);
        expect(userView.match(/nitro-extended-profile__chip--link/g)).toHaveLength(2);
        expect(rule('.nitro-extended-profile__stats')).toContain('grid-template-columns: repeat(3, minmax(0, 1fr));');
        expect(rule('.nitro-extended-profile__chip')).toContain('box-shadow: var(--profile-rim), var(--profile-lift);');
        expect(rule('.nitro-extended-profile__chip-label')).toContain('color: var(--ui-text-muted);');
        expect(rule('.nitro-extended-profile__chip--link .nitro-extended-profile__chip-value')).toContain('text-decoration: underline;');
    });

    it('features the first worn badge in a yellow card in the hero only', () => {
        expect(badgesView).toContain('export const FeaturedBadgeView');
        expect(userView).toContain('className="nitro-extended-profile__featured--hero"');
        expect(badgesView).not.toContain('<FeaturedBadgeView ');
        expect(rule('.nitro-extended-profile__featured')).toContain('background-image: var(--profile-soft-fill);');
        expect(rule('.nitro-extended-profile__featured--hero')).toContain('grid-area: featured;');
    });

    it('switches panes with four pills, the active one in the accent', () => {
        expect(profileView).toContain('<nav className="nitro-extended-profile__tabs">');
        expect(profileView.match(/className={tabClass\('(badges|friends|groups|rooms)'\)}/g)).toHaveLength(4);
        expect(profileView).not.toContain('navigator/search/hotel_view');
        expect(rule('.nitro-extended-profile__tab')).toContain('flex: 1 1 0;');
        expect(rule('.nitro-extended-profile__tab')).toContain('border-radius: var(--ui-radius-pill);');
        expect(rule('.nitro-extended-profile__tab.is-active')).toContain('background-image: var(--ui-pill-active-fill);');
        expect(rule('.nitro-extended-profile__tab.is-active')).toContain('color: var(--ui-accent-text);');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-window__panel')).toContain('background: var(--ui-pane);');
    });

    it('lists the user rooms inside the window, answered by the owner: search', () => {
        const roomsView = read('src/components/user-profile/RoomsContainerView.tsx');
        const navigatorSearch = read('src/hooks/navigator/useNavigatorSearch.ts');

        expect(profileView).toContain("{tab === 'rooms' && <RoomsContainerView username={userProfile.username} />}");
        expect(roomsView).toContain("SendMessageComposer(new NavigatorSearchComposer('hotel_view', query));");
        expect(roomsView).toContain('if (!result || result.data !== query) return;');
        expect(roomsView).toContain('<NavigatorSearchResultItemView key={room.roomId} roomData={room} thumbnail />');
        expect(navigatorSearch).toContain('isReplyForSearch(result.code, result.data, tabCode, filter)');
        expect(rule('.nitro-extended-profile-rooms')).toContain('grid-template-columns: repeat(3, minmax(0, 1fr));');
        expect(rule('.nitro-extended-profile-rooms .nitro-navigator-tile')).toContain('box-shadow: var(--profile-rim), var(--profile-lift);');
    });

    it('lays the badges out four wide with a plus in the empty slots of the own profile', () => {
        expect(badgesView).toContain('const GRID_COLUMNS = 4;');
        expect(badgesView).toContain('const MIN_SLOTS = GRID_COLUMNS * 2;');
        expect(badgesView).toContain('nitro-extended-profile-badges__plus');
        expect(rule('.nitro-extended-profile-badges__grid')).toContain('grid-template-columns: repeat(4, minmax(0, 1fr));');
        expect(rule('.nitro-extended-profile-badges__grid')).toContain('grid-auto-rows: minmax(0, 1fr);');
        expect(rule('.nitro-extended-profile-badges__tile .badge-image')).toContain('transform: scale(2);');
        expect(rule('.nitro-extended-profile-badges__plus')).toContain('border-radius: var(--ui-radius-pill);');
    });

    it('browses the groups as tiles beside a card, the badge doubled and the actions as pills', () => {
        const groupView = read('src/components/groups/views/GroupInformationView.tsx');

        expect(groupView).toContain('<LayoutBadgeImageView badgeCode={groupInformation.badge} isGroup={true} scale={2} />');
        expect(groupView).toContain("className={'nitro-extended-profile-group-info__button' + (isButtonDisabled ? ' is-disabled' : '')}");
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-groups__item')).toContain('box-shadow: var(--profile-rim);');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-groups__item.is-grid-active')).toContain('background-image: var(--ui-pill-active-fill);');
        expect(read('src/components/user-profile/GroupsContainerView.tsx')).toContain('[...groups].sort((a, b) => Number(b.favourite) - Number(a.favourite))');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-window__panel--groups')).toContain('overflow: visible;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-groups__sidebar')).toContain('box-shadow: var(--profile-rim), var(--profile-lift);');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-groups__list')).toContain('overflow-y: auto;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-groups__details')).toContain('overflow: visible;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-group-info__content')).toContain('overflow: hidden;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-group-info__description')).toContain('-webkit-line-clamp: 2;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-group-info__badge-wrap .group-badge')).toContain('transform: none !important;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-group-info__badge-wrap .group-badge')).toContain('width: 80px !important;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-group-info__badge-wrap .group-badge')).toContain('image-rendering: auto;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-group-info__links > *')).toContain('border-radius: var(--ui-radius-pill);');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-group-info__button')).toContain('border-radius: var(--ui-radius-pill) !important;');
        expect(rule('.nitro-extended-profile-window .nitro-extended-profile-group-info__button.is-disabled')).toContain('color: var(--ui-text-muted) !important;');
    });

    it('on a phone states the screen as its size and scrolls the content as one', () => {
        // Same media as the catalog's phone rule in CatalogView.css.
        const start = css.indexOf('@media (max-width: 640px), (orientation: landscape) and (max-height: 520px) {');
        const phone = css.slice(start, css.indexOf('\n}', start));

        expect(start).toBeGreaterThan(-1);
        // NitroCard's min-w-full / min-h-full read as the screen over the zoom: once under 1
        // the window measured ever larger and sat at the 0.4 floor.
        expect(phone).toMatch(/\.nitro-extended-profile-window \{[^}]*width: 100vw !important;[^}]*min-width: 0 !important;[^}]*height: 100vh !important;[^}]*min-height: 0 !important/);
        expect(phone).toMatch(/\.nitro-extended-profile-window__content \{[^}]*overflow-y: auto !important/);
        expect(phone).toMatch(/\.nitro-extended-profile-window__panel \{[^}]*flex: 0 0 auto;[^}]*overflow: visible/);
        expect(phone).toMatch(/\.nitro-extended-profile-groups__list \{[^}]*overflow-y: visible/);
    });
});
