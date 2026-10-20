import { describe, expect, it, vi } from 'vitest';
import { MobileSheetContext, buildMobileSheetGroups, countMobileSheetBadges } from './mobileSheetItems';

vi.mock('../../../api', () => ({
    LocalizeText: (key: string) => (key === 'navigator.createroom.create' ? 'Crea stanza' : key)
}));

const actions: MobileSheetContext['actions'] = {
    visitDesktop: vi.fn(),
    link: vi.fn(),
    openMessenger: vi.fn(),
    openWired: vi.fn(),
    openYouTube: vi.fn(),
    toggleBuildHeight: vi.fn(),
    openHousekeeping: vi.fn()
};

const context = (overrides: Partial<MobileSheetContext> = {}): MobileSheetContext => ({
    isInRoom: false,
    gamesEnabled: false,
    storiesEnabled: false,
    fortuneWheelEnabled: true,
    buildersClubEnabled: true,
    mentionsEnabled: true,
    messengerVisible: false,
    wiredAvailable: false,
    youtubeAvailable: false,
    soundboardAvailable: false,
    buildHeightAvailable: false,
    isMod: false,
    isHousekeeper: false,
    unseenAchievements: 0,
    unseenInventory: 0,
    friendRequests: 0,
    mentionsUnread: 0,
    openTickets: 0,
    actions,
    ...overrides
});

const ids = (groups: ReturnType<typeof buildMobileSheetGroups>, id: string) => groups.find((group) => group.id === id)?.items.map((entry) => entry.id);

describe('buildMobileSheetGroups', () => {
    it('on the hotel view has no room tab, no hotel-view shortcut and no navigator window shortcut', () => {
        const groups = buildMobileSheetGroups(context());

        expect(groups.map((group) => group.id)).toEqual(['social', 'hotel', 'mentions']);
        expect(ids(groups, 'hotel')).toEqual(['home', 'create', 'random']);
    });

    it('gives mentions their own chipless tab, carrying the unread count, only when enabled', () => {
        const mentions = buildMobileSheetGroups(context({ mentionsUnread: 4 })).find((group) => group.id === 'mentions');

        expect(mentions?.items).toEqual([]);
        expect(mentions?.count).toBe(4);
        expect(mentions?.label).toBe('Menzioni');
        expect(buildMobileSheetGroups(context({ mentionsEnabled: false })).map((group) => group.id)).toEqual(['social', 'hotel']);
    });

    it('orders the main tab look, catalog, inventory, builders tool, fortune wheel, achievements, settings and keeps friend requests on the tab itself', () => {
        const groups = buildMobileSheetGroups(context({ friendRequests: 2, messengerVisible: true }));
        const social = groups.find((group) => group.id === 'social');

        expect(social?.items.map((entry) => entry.id)).toEqual(['look', 'catalog', 'inventory', 'buildersclub', 'fortune', 'achievements', 'settings', 'messenger']);
        expect(social?.items.map((entry) => entry.label)).toEqual(['Cambia Look', 'Catalogo', 'Inventario', 'Builders tool', 'Ruota della fortuna', 'Traguardi', 'Impostazioni', 'Messaggi']);
        expect(social?.count).toBe(2);
        expect(social?.label).toBe('Menù principale');
        expect(groups.find((group) => group.id === 'hotel')?.label).toBe('Navigatore');
    });

    it('in a room adds the hotel-view shortcut and slots the room tools into the main tab before the fortune wheel', () => {
        const groups = buildMobileSheetGroups(context({ isInRoom: true, wiredAvailable: true, youtubeAvailable: true, soundboardAvailable: true, buildHeightAvailable: true, isMod: true }));

        expect(ids(groups, 'hotel')?.[0]).toBe('hotelview');
        expect(groups.map((group) => group.id)).toEqual(['social', 'avatar', 'hotel', 'mentions']);
        expect(ids(groups, 'social')).toEqual(['look', 'catalog', 'inventory', 'buildersclub', 'camera', 'wired', 'youtube', 'soundboard', 'buildheight', 'fortune', 'achievements', 'modtools', 'settings']);
    });

    it('in a room gives the own avatar its chipless tab after the main one, the one the bezel menu shows on desktop', () => {
        const avatar = buildMobileSheetGroups(context({ isInRoom: true })).find((group) => group.id === 'avatar');

        expect(avatar?.items).toEqual([]);
        expect(avatar?.label).toBe('Gestione Avatar');
        expect(buildMobileSheetGroups(context()).some((group) => group.id === 'avatar')).toBe(false);
    });

    it('keeps staff tools in the main tab after achievements, outside rooms too', () => {
        const groups = buildMobileSheetGroups(context({ isMod: true, isHousekeeper: true, openTickets: 2 }));

        expect(ids(groups, 'social')).toEqual(['look', 'catalog', 'inventory', 'buildersclub', 'fortune', 'achievements', 'modtools', 'housekeeping', 'settings']);
        expect(groups.find((group) => group.id === 'social')?.items.find((entry) => entry.id === 'modtools')?.count).toBe(2);
    });

    it('prefers hotel texts and falls back to Italian when a key is missing', () => {
        const groups = buildMobileSheetGroups(context());
        const hotel = groups.find((group) => group.id === 'hotel');

        expect(hotel?.items.find((entry) => entry.id === 'create')?.label).toBe('Crea stanza');
        expect(hotel?.items.find((entry) => entry.id === 'random')?.label).toBe('Un posto nuovo');
        expect(hotel?.items.find((entry) => entry.id === 'home')?.label).toBe('La mia Base');
    });

    it('routes a tile to the same link event as the desktop icon', () => {
        const groups = buildMobileSheetGroups(context());

        groups.find((group) => group.id === 'social')?.items[0].onSelect();
        groups.find((group) => group.id === 'hotel')?.items[1].onSelect();

        expect(actions.link).toHaveBeenCalledWith('avatar-editor/toggle');
        expect(actions.link).toHaveBeenCalledWith('navigator/create');
    });

    it('sums the badges the handle shows while closed', () => {
        const groups = buildMobileSheetGroups(context({ unseenInventory: 2, friendRequests: 3, mentionsUnread: 1 }));

        expect(countMobileSheetBadges(groups)).toBe(6);
    });
});
