import { LocalizeText } from '../../../api';

export type MobileSheetItem = {
    id: string;
    icon: string;
    label: string;
    count?: number;
    onSelect: () => void;
};

export type MobileSheetGroupId = 'hotel' | 'social' | 'avatar' | 'mentions';

export type MobileSheetGroup = {
    id: MobileSheetGroupId;
    label: string;
    items: MobileSheetItem[];
    /* Alerts the tab itself carries, beyond its items (friend requests live inline). */
    count?: number;
};

export type MobileSheetContext = {
    isInRoom: boolean;
    gamesEnabled: boolean;
    storiesEnabled: boolean;
    fortuneWheelEnabled: boolean;
    buildersClubEnabled: boolean;
    mentionsEnabled: boolean;
    messengerVisible: boolean;
    wiredAvailable: boolean;
    youtubeAvailable: boolean;
    soundboardAvailable: boolean;
    buildHeightAvailable: boolean;
    isMod: boolean;
    isHousekeeper: boolean;
    unseenAchievements: number;
    unseenInventory: number;
    friendRequests: number;
    mentionsUnread: number;
    openTickets: number;
    actions: {
        visitDesktop: () => void;
        link: (link: string) => void;
        openMessenger: () => void;
        openWired: () => void;
        openYouTube: () => void;
        toggleBuildHeight: () => void;
        openHousekeeping: () => void;
    };
};

/* The menu's own labels are Olympus `mobile.sheet.*` keys, carried by both bundled packs: the stock
   `toolbar.icon.label.*` keys only exist in the hotel's base language. An entry that opens a window
   reuses that window's title instead. */
export const mobileSheetText = (key: string, fallback: string): string => {
    const value = LocalizeText(key);

    return !value || value === key ? fallback : value;
};

const text = mobileSheetText;

const item = (id: string, icon: string, label: string, onSelect: () => void, count = 0): MobileSheetItem => ({
    id,
    icon,
    label,
    onSelect,
    ...(count > 0 ? { count } : {})
});

export const buildMobileSheetGroups = (ctx: MobileSheetContext): MobileSheetGroup[] => {
    const { actions } = ctx;
    const hotel: MobileSheetItem[] = [];
    const social: MobileSheetItem[] = [];

    if (ctx.isInRoom) hotel.push(item('hotelview', 'habbo', text('mobile.sheet.hotel_view', 'Vista hotel'), actions.visitDesktop));
    hotel.push(item('home', 'house', text('mobile.sheet.home_room', 'La mia Base'), () => actions.link('navigator/goto/home')));
    hotel.push(item('create', 'rooms', text('mobile.sheet.create_room', 'Crea stanza'), () => actions.link('navigator/create')));
    hotel.push(item('random', 'joinroom', text('mobile.sheet.random_room', 'Un posto nuovo'), () => actions.link('navigator/goto/random_friending_room')));
    if (ctx.gamesEnabled) hotel.push(item('games', 'game', text('mobile.sheet.games', 'Giochi'), () => actions.link('games/toggle')));
    if (ctx.storiesEnabled) hotel.push(item('stories', 'stories', text('mobile.sheet.stories', 'Stories'), () => actions.link('stories/toggle')));

    /* One main menu: the own look first, then the shops, the room tools (only in a
       room), the fortune wheel, achievements, staff tools and settings; friends, friend
       search and mentions are listed inline (below the chips and in their own tab). */
    social.push(item('look', 'me-clothing', text('mobile.sheet.look', 'Cambia Look'), () => actions.link('avatar-editor/toggle')));
    social.push(item('catalog', 'catalog', text('mobile.sheet.catalog', 'Catalogo'), () => actions.link('catalog/toggle/normal')));
    social.push(item('inventory', 'inventory', text('mobile.sheet.inventory', 'Inventario'), () => actions.link('inventory/toggle'), ctx.unseenInventory));
    if (ctx.buildersClubEnabled) social.push(item('buildersclub', 'buildersclub', text('mobile.sheet.builders_tool', 'Builders tool'), () => actions.link('builders-tool/toggle')));
    if (ctx.isInRoom) {
        social.push(item('camera', 'camera', text('mobile.sheet.camera', 'Fotocamera'), () => actions.link('camera/toggle')));
        if (ctx.wiredAvailable) social.push(item('wired', 'wired-tools', text('mobile.sheet.wired', 'Wired'), actions.openWired));
        if (ctx.youtubeAvailable) social.push(item('youtube', 'youtube', text('mobile.sheet.youtube', 'YouTube'), actions.openYouTube));
        if (ctx.soundboardAvailable) social.push(item('soundboard', 'soundboard', text('mobile.sheet.soundboard', 'Soundboard'), () => actions.link('soundboard/toggle')));
        if (ctx.buildHeightAvailable) social.push(item('buildheight', 'buildheight', text('widget.buildheight.title', 'Altezza di costruzione'), actions.toggleBuildHeight));
    }
    if (ctx.fortuneWheelEnabled) social.push(item('fortune', 'fortune-wheel', text('mobile.sheet.fortune_wheel', 'Ruota della fortuna'), () => actions.link('fortune-wheel/toggle')));
    social.push(item('achievements', 'progression', text('mobile.sheet.achievements', 'Traguardi'), () => actions.link('achievements/toggle'), ctx.unseenAchievements));
    if (ctx.isMod) social.push(item('modtools', 'modtools', text('modtools.window.title', 'Strumenti Mod'), () => actions.link('mod-tools/toggle'), ctx.openTickets));
    if (ctx.isHousekeeper) social.push(item('housekeeping', 'housekeeping', text('mobile.sheet.housekeeping', 'Housekeeping'), actions.openHousekeeping));
    social.push(item('settings', 'me-settings', text('mobile.sheet.settings', 'Impostazioni'), () => actions.link('user-settings/toggle')));
    if (ctx.messengerVisible) social.push(item('messenger', 'message', text('mobile.sheet.messenger', 'Messaggi'), actions.openMessenger));

    const groups: MobileSheetGroup[] = [
        { id: 'social', label: text('mobile.sheet.tab.main', 'Menù principale'), items: social, ...(ctx.friendRequests > 0 ? { count: ctx.friendRequests } : {}) },
        /* No chips: the tab body is the own avatar's menu, the one the bezel shows on desktop. */
        ...(ctx.isInRoom ? [{ id: 'avatar' as const, label: text('mobile.sheet.tab.avatar', 'Gestione Avatar'), items: [] }] : []),
        { id: 'hotel', label: text('mobile.sheet.tab.hotel', 'Navigatore'), items: hotel },
        /* No chips: the tab body is the mention list itself. */
        ...(ctx.mentionsEnabled ? [{ id: 'mentions' as const, label: text('mobile.sheet.tab.mentions', 'Menzioni'), items: [], ...(ctx.mentionsUnread > 0 ? { count: ctx.mentionsUnread } : {}) }] : [])
    ];

    return groups.filter((group) => group.id === 'mentions' || group.id === 'avatar' || group.items.length > 0);
};

export const countMobileSheetBadges = (groups: MobileSheetGroup[]): number =>
    groups.reduce((total, group) => total + (group.count ?? 0) + group.items.reduce((sum, entry) => sum + (entry.count ?? 0), 0), 0);
