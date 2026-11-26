import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MobileSheetOwnActions } from './MobileSheetOwnActions';

const mocks = vi.hoisted(() => ({
    createLinkEvent: vi.fn(),
    sendSignMessage: vi.fn(),
    sendDanceMessage: vi.fn(),
    sendExpressionMessage: vi.fn()
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

vi.mock('@olympus/renderer', () => ({
    AvatarAction: { POSTURE_STAND: 'std', POSTURE_SWIM: 'swim' },
    AvatarExpressionEnum: { BLOW: { ordinal: 2 }, IDLE: { ordinal: 3 }, LAUGH: { ordinal: 4 }, WAVE: { ordinal: 1 } },
    CreateLinkEvent: mocks.createLinkEvent,
    RoomControllerLevel: { GUEST: 0 },
    RoomObjectVariable: { FIGURE_DANCE: 'figure_dance', FIGURE_EFFECT: 'figure_effect' },
    RoomSessionDanceEvent: { RSDE_DANCE: 'RSDE_DANCE' }
}));

vi.mock('../../../events', () => ({ GuideToolEvent: class {} }));

vi.mock('../../../api', () => ({
    GetCanStandUp: () => false,
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    GetOwnPosture: () => 'std',
    GetOwnRoomObject: () => ({ model: { getValue: () => 0 } }),
    GetSessionDataManager: () => ({ userName: 'tester', userId: 42, isModerator: false }),
    GetUserProfile: vi.fn(),
    HasHabboClub: () => true,
    HasHabboVip: () => true,
    IsRidingHorse: () => false,
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    PostureTypeEnum: { POSTURE_SIT: 'sit', POSTURE_STAND: 'stand' }
}));

vi.mock('../../../hooks', () => ({
    useNitroEvent: vi.fn(),
    useRoom: () => ({
        roomSession: {
            ownRoomIndex: 7,
            isRoomOwner: true,
            controllerLevel: 4,
            sendDanceMessage: mocks.sendDanceMessage,
            sendExpressionMessage: mocks.sendExpressionMessage,
            sendSignMessage: mocks.sendSignMessage
        }
    }),
    useSessionInfo: () => ({ canUseGuideTool: false }),
    useWiredTools: () => ({ openInspectionForUser: vi.fn(), showInspectButton: false })
}));

const discs = () => Array.from(document.querySelectorAll('.mobile-sheet__peer-quick-btn .mobile-sheet__peer-quick-label')).map((element) => element.textContent);
const rows = () => Array.from(document.querySelectorAll('.mobile-sheet__peer-row-label')).map((element) => element.textContent);
const button = (label: string) => Array.from(document.querySelectorAll('button')).find((element) => element.textContent === label);

describe('own avatar actions in the mobile sheet', () => {
    it('lays the bezel slices out as discs and the "more" entries inline as rows, no sub-menu for them', () => {
        render(<MobileSheetOwnActions onClose={vi.fn()} />);

        expect(discs()).toEqual(['infostand.link.expressions', 'widget.memenu.dance', 'infostand.show.signs', 'widget.memenu.myclothes', 'widget.memenu.effects', 'Handitem']);
        expect(rows()).toEqual(['Custom nickname', 'Badge leaderboard', 'Badge creator', 'Forums', 'widget.avatar.decorate']);
        expect(document.querySelector('.mobile-sheet__peer-title')).toBeNull();
    });

    it('opens the signs as a grid of all eighteen under a back title, and sends the tapped one', () => {
        const onClose = vi.fn();

        render(<MobileSheetOwnActions onClose={onClose} />);
        fireEvent.click(button('infostand.show.signs'));

        expect(document.querySelector('.mobile-sheet__peer-title')).toHaveTextContent('infostand.show.signs');
        expect(document.querySelector('.mobile-sheet__peer-quick')).toHaveClass('is-grid');
        expect(discs()).toHaveLength(18);
        expect(rows()).toEqual([]);
        // The sign artwork is an SVG <image>: bare in HTML it would draw nothing.
        expect(button('Cuore').querySelector('svg image')).toHaveAttribute('width', '15');

        fireEvent.click(button('Cuore'));

        expect(mocks.sendSignMessage).toHaveBeenCalledWith(11);
        expect(onClose).toHaveBeenCalled();
    });

    it('lists a dance sub-menu as rows and goes back to the main menu from its title', () => {
        render(<MobileSheetOwnActions onClose={vi.fn()} />);
        fireEvent.click(button('widget.memenu.dance'));

        expect(rows()).toEqual(['widget.memenu.dance.stop', 'widget.memenu.dance1', 'widget.memenu.dance2', 'widget.memenu.dance3', 'widget.memenu.dance4']);
        expect(button('widget.memenu.dance.stop')).toBeDisabled();

        fireEvent.click(document.querySelector('.mobile-sheet__peer-title'));

        expect(discs()[0]).toBe('infostand.link.expressions');
    });

    it('reaches decorating through the avatar-info link, since that state lives in the room widget', () => {
        const onClose = vi.fn();

        render(<MobileSheetOwnActions onClose={onClose} />);
        fireEvent.click(button('widget.avatar.decorate'));

        expect(mocks.createLinkEvent).toHaveBeenCalledWith('avatar-info/decorate');
        expect(onClose).toHaveBeenCalled();
    });
});
