import { cleanup, fireEvent, render } from '@testing-library/react';
import { type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AvatarInfoWidgetAvatarView } from './AvatarInfoWidgetAvatarView';
import { BEZEL_DROP, BEZEL_HEAD_GAP } from './AvatarInfoWidgetOwnAvatarView';

const mocks = vi.hoisted(() => ({
    canRequestFriend: true,
    createLinkEvent: vi.fn(),
    isIgnored: false,
    respectRemaining: 3,
    sendAmbassadorAlertMessage: vi.fn(),
    sendKickMessage: vi.fn(),
    sendMuteMessage: vi.fn(),
    showInspectButton: false
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.canRequestFriend = true;
    mocks.isIgnored = false;
    mocks.respectRemaining = 3;
    mocks.showInspectButton = false;
});

vi.mock('@olympus/renderer', () => ({
    CreateLinkEvent: mocks.createLinkEvent,
    FlatControllerAddedEvent: class {},
    FlatControllerRemovedEvent: class {},
    GetSessionDataManager: () => ({ ignoreUser: vi.fn(), unignoreUser: vi.fn() }),
    RoomControllerLevel: { GUEST: 1, NONE: 0 },
    RoomObjectCategory: { UNIT: 100 },
    RoomObjectVariable: { FIGURE_CARRY_OBJECT: 'figure_carry_object' },
    RoomUnitGiveHandItemComposer: class {},
    SetRelationshipStatusComposer: class {},
    TradingOpenComposer: class {}
}));

vi.mock('../../../../../api', () => ({
    DispatchUiEvent: vi.fn(),
    GetOwnRoomObject: () => ({ model: { getValue: () => 0 } }),
    GetUserProfile: vi.fn(),
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    MessengerFriend: { RELATIONSHIP_BOBBA: 3, RELATIONSHIP_HEART: 1, RELATIONSHIP_NONE: 0, RELATIONSHIP_SMILE: 2 },
    ReportType: { BULLY: 1 },
    RoomWidgetUpdateChatInputContentEvent: class {
        static WHISPER = 'whisper';
    },
    SendMessageComposer: vi.fn()
}));

vi.mock('../../../../../events', () => ({ HelpNameChangeEvent: class {} }));

vi.mock('../../../../../hooks', () => ({
    useFriends: () => ({ canRequestFriend: () => mocks.canRequestFriend }),
    useHelp: () => ({ report: vi.fn() }),
    useIsUserIgnored: () => mocks.isIgnored,
    useMessageEvent: vi.fn(),
    useRoom: () => ({
        isHandItemBlocked: false,
        roomSession: {
            sendAmbassadorAlertMessage: mocks.sendAmbassadorAlertMessage,
            sendKickMessage: mocks.sendKickMessage,
            sendMuteMessage: mocks.sendMuteMessage
        }
    }),
    useSessionInfo: () => ({ respectUser: vi.fn(), userRespectRemaining: mocks.respectRemaining }),
    useWiredTools: () => ({ openInspectionForUser: vi.fn(), showInspectButton: mocks.showInspectButton })
}));

vi.mock('../../context-menu/ContextMenuView', () => ({
    ContextMenuView: ({
        children,
        classNames = [],
        headGap,
        tallAvatarOffset
    }: {
        children: ReactNode;
        classNames?: string[];
        headGap?: number;
        tallAvatarOffset?: number;
    }) => (
        <div className={classNames.join(' ')} data-head-gap={headGap} data-tall-avatar-offset={tallAvatarOffset}>
            {children}
        </div>
    )
}));

const avatarInfo = {
    amIAnyRoomController: false,
    amIOwner: true,
    canBeBanned: true,
    canBeKicked: true,
    canBeMuted: false,
    isAmbassador: false,
    isGuildRoom: false,
    name: 'prova',
    roomIndex: 3,
    targetRoomControllerLevel: 0,
    userType: 1,
    webID: 10
} as any;

const renderMenu = (onClose = vi.fn(), overrides: Record<string, unknown> = {}) =>
    render(<AvatarInfoWidgetAvatarView avatarInfo={{ ...avatarInfo, ...overrides }} onClose={onClose} />);

const segmentLabels = () => Array.from(document.querySelectorAll('.bezel-seg')).map((element) => element.getAttribute('aria-label'));
const segment = (label: string) => document.querySelector(`.bezel-seg[aria-label="${label}"]`) as HTMLElement;

describe('other-avatar bezel menu', () => {
    it('draws the same bezel as the own-avatar menu, with the everyday actions on the ring and moderation under more', () => {
        renderMenu();

        const menu = document.querySelector('.bezel-menu');

        expect(menu).not.toBeNull();
        expect(document.querySelector('.nitro-avatar-action-menu')).toBeNull();
        expect(menu).toHaveAttribute('data-tall-avatar-offset', String(BEZEL_DROP));
        expect(menu).toHaveAttribute('data-head-gap', String(BEZEL_HEAD_GAP));
        expect(document.querySelector('.bezel-crown')).toHaveTextContent('prova');
        expect(segmentLabels()).toEqual([
            'infostand.button.friend',
            'infostand.button.trade',
            'infostand.button.whisper',
            'infostand.button.respect',
            'infostand.button.ignore',
            'infostand.button.report',
            'Altro'
        ]);
    });

    it('swaps friend for relationship once they are friends and ignore for unignore once ignored', () => {
        mocks.canRequestFriend = false;
        mocks.isIgnored = true;
        renderMenu();

        expect(segment('infostand.link.relationship')).not.toBeNull();
        expect(segment('infostand.button.unignore')).not.toBeNull();
        expect(segment('infostand.button.friend')).toBeNull();
    });

    it('walks more > moderate > mute and back without closing', () => {
        const onClose = vi.fn();

        renderMenu(onClose);
        fireEvent.click(segment('Altro'));
        expect(segmentLabels()).toEqual(['generic.back', 'infostand.link.moderate']);

        fireEvent.click(segment('infostand.link.moderate'));
        expect(segmentLabels()).toEqual([
            'generic.back',
            'infostand.button.kick',
            'infostand.button.mute',
            'infostand.button.ban',
            'infostand.button.giverights'
        ]);
        expect(segment('infostand.button.mute')).not.toHaveAttribute('aria-disabled');

        fireEvent.click(segment('infostand.button.ban'));
        expect(segmentLabels()).toEqual(['generic.back', 'infostand.button.ban_hour', 'infostand.button.ban_day', 'infostand.button.perm_ban']);

        fireEvent.click(segment('generic.back'));
        expect(segment('infostand.button.kick')).not.toBeNull();
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.click(segment('infostand.button.kick'));
        expect(mocks.sendKickMessage).toHaveBeenCalledWith(10);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('keeps the ambassador tools inside moderate: alert on the ring, long mutes in the mute sub-ring', () => {
        const onClose = vi.fn();

        renderMenu(onClose, { amIOwner: false, canBeBanned: false, canBeKicked: false, isAmbassador: true });
        fireEvent.click(segment('Altro'));
        expect(segmentLabels()).toEqual(['generic.back', 'infostand.link.moderate']);
        expect(segment('infostand.link.ambassador')).toBeNull();

        fireEvent.click(segment('infostand.link.moderate'));
        expect(segmentLabels()).toEqual(['generic.back', 'infostand.button.kick', 'infostand.button.mute', 'infostand.button.ban', 'Avvisa']);

        fireEvent.click(segment('infostand.button.mute'));
        expect(segmentLabels()).toEqual([
            'generic.back',
            'infostand.button.mute_2min',
            'infostand.button.mute_5min',
            'infostand.button.mute_10min',
            'infostand.button.mute_60min',
            'infostand.button.mute_18hour'
        ]);

        fireEvent.click(segment('infostand.button.mute_18hour'));
        expect(mocks.sendMuteMessage).toHaveBeenCalledWith(10, 1080);
        expect(onClose).toHaveBeenCalledTimes(1);

        cleanup();
        renderMenu(onClose, { isAmbassador: true });
        fireEvent.click(segment('Altro'));
        fireEvent.click(segment('infostand.link.moderate'));
        fireEvent.click(segment('Avvisa'));
        expect(mocks.sendAmbassadorAlertMessage).toHaveBeenCalledWith(10);
    });

    it('sends staff to the mod-tools user card for the alert, where the reason is typed', () => {
        const onClose = vi.fn();

        renderMenu(onClose, { amIAnyRoomController: true, amIOwner: false, canBeBanned: false, canBeKicked: false });
        fireEvent.click(segment('Altro'));
        fireEvent.click(segment('infostand.link.moderate'));
        expect(segmentLabels()).toEqual(['generic.back', 'infostand.button.kick', 'infostand.button.mute', 'infostand.button.ban', 'Avvisa']);

        fireEvent.click(segment('Avvisa'));
        expect(mocks.createLinkEvent).toHaveBeenCalledWith('mod-tools/open-user-info/10');
        expect(mocks.sendAmbassadorAlertMessage).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('hides the alert from owners who are neither staff nor ambassadors, since the emulator flags them as scripters', () => {
        renderMenu(vi.fn(), { canBeBanned: false, canBeKicked: false });
        fireEvent.click(segment('Altro'));
        fireEvent.click(segment('infostand.link.moderate'));
        expect(segmentLabels()).toEqual([
            'generic.back',
            'infostand.button.kick',
            'infostand.button.mute',
            'infostand.button.ban',
            'infostand.button.giverights'
        ]);
    });
});
