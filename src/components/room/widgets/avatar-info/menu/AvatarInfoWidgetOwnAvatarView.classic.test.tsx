import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AvatarInfoWidgetOwnAvatarView, BEZEL_DROP, SIGN_PAGES, SIGNS_PER_PAGE } from './AvatarInfoWidgetOwnAvatarView';

const mocks = vi.hoisted(() => ({
    canUseGuideTool: false,
    config: new Map<string, unknown>(),
    createLinkEvent: vi.fn(),
    dispatchUiEvent: vi.fn(),
    effectId: 0,
    hasClub: true,
    hasVip: true,
    posture: 'std',
    sendDanceMessage: vi.fn(),
    sendExpressionMessage: vi.fn(),
    sendPostureMessage: vi.fn(),
    sendSignMessage: vi.fn(),
    showInspectButton: true
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.config.clear();
    mocks.canUseGuideTool = false;
    mocks.effectId = 0;
    mocks.hasClub = true;
    mocks.hasVip = true;
    mocks.posture = 'std';
    mocks.showInspectButton = true;
});

vi.mock('@olympus/renderer', () => ({
    AvatarAction: { POSTURE_STAND: 'std', POSTURE_SWIM: 'swim' },
    AvatarExpressionEnum: {
        BLOW: { ordinal: 2 },
        IDLE: { ordinal: 3 },
        LAUGH: { ordinal: 4 },
        WAVE: { ordinal: 1 }
    },
    CreateLinkEvent: mocks.createLinkEvent,
    RoomControllerLevel: { GUEST: 0 },
    RoomObjectCategory: { UNIT: 100 },
    RoomObjectVariable: { FIGURE_EFFECT: 'figure_effect' },
    RoomUnitDropHandItemComposer: class {}
}));

vi.mock('../../../../../api', () => ({
    DispatchUiEvent: mocks.dispatchUiEvent,
    GetCanStandUp: () => false,
    GetConfigurationValue: (key: string, fallback: unknown) => (mocks.config.has(key) ? mocks.config.get(key) : fallback),
    GetOwnPosture: () => mocks.posture,
    GetOwnRoomObject: () => ({ model: { getValue: () => mocks.effectId } }),
    GetUserProfile: vi.fn(),
    HasHabboClub: () => mocks.hasClub,
    HasHabboVip: () => mocks.hasVip,
    IsRidingHorse: () => false,
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    PostureTypeEnum: { POSTURE_SIT: 'sit', POSTURE_STAND: 'stand' },
    SendMessageComposer: vi.fn()
}));

vi.mock('../../../../../events', () => ({
    GuideToolEvent: class {
        static SHOW_GUIDE_TOOL = 'GTE_SHOW_GUIDE_TOOL';
        constructor(public type: string) {}
    },
    HelpNameChangeEvent: class {}
}));

vi.mock('../../../../../hooks', () => ({
    useRoom: () => ({
        roomSession: {
            sendDanceMessage: mocks.sendDanceMessage,
            sendExpressionMessage: mocks.sendExpressionMessage,
            sendPostureMessage: mocks.sendPostureMessage,
            sendSignMessage: mocks.sendSignMessage
        }
    }),
    useSessionInfo: () => ({ canUseGuideTool: mocks.canUseGuideTool }),
    useWiredTools: () => ({ openInspectionForUser: vi.fn(), showInspectButton: mocks.showInspectButton })
}));

vi.mock('../../context-menu/ContextMenuView', () => ({
    ContextMenuView: ({
        children,
        classNames = [],
        freezePositionOnHover,
        maximumVerticalLeadRatio,
        tallAvatarOffset
    }: {
        children: ReactNode;
        classNames?: string[];
        freezePositionOnHover?: boolean;
        maximumVerticalLeadRatio?: number;
        tallAvatarOffset?: number;
    }) => (
        <div
            className={classNames.join(' ')}
            data-freeze-position-on-hover={String(freezePositionOnHover)}
            data-maximum-vertical-lead-ratio={maximumVerticalLeadRatio}
            data-tall-avatar-offset={tallAvatarOffset}
        >
            {children}
        </div>
    )
}));

const avatarInfo = {
    allowNameChange: true,
    amIAnyRoomController: false,
    amIOwner: true,
    carryItem: 7,
    name: 'tester',
    roomControllerLevel: 0,
    roomIndex: 7,
    userType: 1,
    webID: 42
} as any;

const renderMenu = (onClose = vi.fn(), isDancing = false) =>
    render(<AvatarInfoWidgetOwnAvatarView avatarInfo={avatarInfo} isDancing={isDancing} setIsDecorating={vi.fn()} onClose={onClose} />);

const segmentLabels = () => Array.from(document.querySelectorAll('.bezel-seg')).map((element) => element.getAttribute('aria-label'));
const segment = (label: string) => document.querySelector(`.bezel-seg[aria-label="${label}"]`);

describe('own-avatar bezel menu', () => {
    it('undresses the context menu wrapper and lays MODE_NORMAL out as seven slices with the look in the middle', () => {
        renderMenu();

        const menu = document.querySelector('.bezel-menu');

        expect(menu).not.toHaveClass('nitro-avatar-action-menu');
        expect(menu).toHaveAttribute('data-tall-avatar-offset', String(BEZEL_DROP));
        expect(menu).toHaveAttribute('data-maximum-vertical-lead-ratio', '0.05');
        expect(menu).toHaveAttribute('data-freeze-position-on-hover', 'undefined');
        expect(document.querySelector('.bezel-crown')).toHaveClass('bezel-crown--name');
        expect(document.querySelector('.bezel-crown')).toHaveTextContent('tester');
        const labels = segmentLabels();

        expect(labels).toEqual([
            'infostand.link.expressions',
            'widget.memenu.dance',
            'infostand.show.signs',
            'widget.memenu.myclothes',
            'widget.memenu.effects',
            'Handitem',
            'Altro'
        ]);
        expect(labels[Math.floor(labels.length / 2)]).toBe('widget.memenu.myclothes');
        expect(segment('infostand.link.expressions').querySelector('.bezel-seg__mark')).not.toBeNull();
        expect(segment('widget.memenu.myclothes').querySelector('.bezel-seg__mark')).toBeNull();
        expect(screen.queryByText('product.type.effect')).not.toBeInTheDocument();
    });

    it('keeps the seven slices without club, with a direct dance segment', () => {
        mocks.hasClub = false;

        renderMenu();

        expect(segmentLabels()).toEqual([
            'infostand.link.expressions',
            'widget.memenu.dance',
            'infostand.show.signs',
            'widget.memenu.myclothes',
            'widget.memenu.effects',
            'Handitem',
            'Altro'
        ]);
        expect(segment('widget.memenu.dance').querySelector('.bezel-seg__mark')).toBeNull();

        fireEvent.click(segment('widget.memenu.dance'));
        expect(mocks.sendDanceMessage).toHaveBeenCalledWith(1);
    });

    it('keeps the direct actions wired and closes after them', () => {
        const onClose = vi.fn();

        renderMenu(onClose);

        fireEvent.click(segment('widget.memenu.myclothes'));
        fireEvent.click(segment('widget.memenu.effects'));
        fireEvent.click(segment('Handitem'));

        expect(mocks.createLinkEvent).toHaveBeenCalledWith('avatar-editor/show');
        expect(mocks.createLinkEvent).toHaveBeenCalledWith('avatar-effects/show');
        expect(mocks.createLinkEvent).toHaveBeenCalledWith('hand-items/show');
        expect(onClose).toHaveBeenCalledTimes(3);
    });

    it('opens the expressions sub-menu behind a dark back segment, and back returns to MODE_NORMAL', () => {
        const onClose = vi.fn();

        renderMenu(onClose);

        fireEvent.click(segment('infostand.link.expressions'));

        expect(onClose).not.toHaveBeenCalled();
        expect(document.querySelector('.bezel-crown')).toHaveClass('bezel-crown--sub');
        expect(document.querySelector('.bezel-crown')).toHaveTextContent('infostand.link.expressions');
        expect(segmentLabels()).toEqual([
            'generic.back',
            'widget.memenu.sit',
            'widget.memenu.wave',
            'widget.memenu.blow',
            'widget.memenu.laugh',
            'widget.memenu.idle'
        ]);
        expect(segment('generic.back')).toHaveClass('bezel-seg--back');

        fireEvent.mouseEnter(segment('widget.memenu.wave'));
        expect(document.querySelector('.bezel-crown')).toHaveTextContent('widget.memenu.wave');
        fireEvent.mouseLeave(segment('widget.memenu.wave'));
        expect(document.querySelector('.bezel-crown')).toHaveTextContent('infostand.link.expressions');

        fireEvent.click(segment('generic.back'));
        expect(segmentLabels()[0]).toBe('infostand.link.expressions');
        expect(document.querySelector('.bezel-crown')).toHaveClass('bezel-crown--name');
        expect(onClose).not.toHaveBeenCalled();
    });

    it('locks the premium expressions without VIP and sends the visitor to the HC centre', () => {
        const onClose = vi.fn();
        mocks.hasVip = false;

        renderMenu(onClose);
        fireEvent.click(segment('infostand.link.expressions'));

        expect(segment('widget.memenu.blow')).toHaveClass('is-locked');
        expect(segment('widget.memenu.blow')).not.toHaveClass('is-disabled');
        fireEvent.click(segment('widget.memenu.blow'));
        expect(mocks.createLinkEvent).toHaveBeenCalledWith('habboUI/open/hccenter');
        expect(mocks.sendExpressionMessage).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });

    it('moves the Polaris extras, decorate and wired inspection into MODE_MORE, without name change or hand-item drop', () => {
        const onClose = vi.fn();
        const setIsDecorating = vi.fn();

        render(<AvatarInfoWidgetOwnAvatarView avatarInfo={avatarInfo} isDancing={false} setIsDecorating={setIsDecorating} onClose={onClose} />);
        fireEvent.click(segment('Altro'));

        expect(segmentLabels()).toEqual([
            'generic.back',
            'Custom nickname',
            'Badge leaderboard',
            'Badge creator',
            'Forums',
            'widget.avatar.decorate',
            'infostand.button.wired_inspect'
        ]);
        expect(document.querySelector('.bezel-seg.is-disabled')).toBeNull();

        fireEvent.click(segment('widget.avatar.decorate'));
        expect(setIsDecorating).toHaveBeenCalledWith(true);
        expect(onClose).toHaveBeenCalledTimes(1);

        fireEvent.click(segment('Custom nickname'));
        expect(mocks.createLinkEvent).toHaveBeenCalledWith('customize/show');
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('drops decorate from MODE_MORE without club or room rights', () => {
        mocks.hasClub = false;

        renderMenu();
        fireEvent.click(segment('Altro'));

        expect(segmentLabels()).toEqual(['generic.back', 'Custom nickname', 'Badge leaderboard', 'Badge creator', 'Forums', 'infostand.button.wired_inspect']);
    });

    it('opens the badge creator and the group forums from MODE_MORE', () => {
        const onClose = vi.fn();

        renderMenu(onClose);
        fireEvent.click(segment('Altro'));
        fireEvent.click(segment('Badge creator'));
        expect(mocks.createLinkEvent).toHaveBeenLastCalledWith('badge-creator/show');

        fireEvent.click(segment('Forums'));
        expect(mocks.createLinkEvent).toHaveBeenLastCalledWith('groupforum/show');
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('offers the guide tool only to who holds the perk on a hotel with guides on, and never overfills the ring', () => {
        mocks.canUseGuideTool = true;
        renderMenu();
        fireEvent.click(segment('Altro'));
        expect(segment('guide.help.guide.tool.title')).toBeNull();
        cleanup();

        mocks.canUseGuideTool = false;
        mocks.config.set('guides.enabled', true);
        renderMenu();
        fireEvent.click(segment('Altro'));
        expect(segment('guide.help.guide.tool.title')).toBeNull();
        cleanup();

        mocks.canUseGuideTool = true;
        renderMenu();
        fireEvent.click(segment('Altro'));

        /* Back plus seven is what a page of signs already puts on the band. */
        expect(segmentLabels()).toHaveLength(SIGNS_PER_PAGE + 2);
        fireEvent.click(segment('guide.help.guide.tool.title'));
        expect(mocks.dispatchUiEvent).toHaveBeenCalledWith(expect.objectContaining({ type: 'GTE_SHOW_GUIDE_TOOL' }));
    });

    it('pages the 18 signs through the band, six between back and the arrow, and the arrow wraps without closing', () => {
        const onClose = vi.fn();

        renderMenu(onClose);
        fireEvent.click(segment('infostand.show.signs'));

        expect(SIGN_PAGES).toBe(3);
        expect(document.querySelector('[data-tall-avatar-offset]')).toHaveAttribute('data-tall-avatar-offset', String(BEZEL_DROP));
        expect(document.querySelector('.bezel-crown')).toHaveTextContent('infostand.show.signs');
        expect(segmentLabels()).toEqual(['generic.back', '1', '2', '3', '4', '5', '6', 'Altri segnali 1/3']);
        expect(document.querySelectorAll('.bezel-seg')).toHaveLength(SIGNS_PER_PAGE + 2);
        expect(document.querySelector('.bezel-seg[data-item="signs_next"]')).toBe(segment('Altri segnali 1/3'));

        fireEvent.click(segment('Altri segnali 1/3'));
        expect(onClose).not.toHaveBeenCalled();
        expect(segmentLabels()).toEqual(['generic.back', '7', '8', '9', '10', 'Cuore', 'Teschio', 'Altri segnali 2/3']);
        expect(segment('Cuore').querySelector('image')).toHaveAttribute('width', '15');

        fireEvent.click(segment('Altri segnali 2/3'));
        expect(segmentLabels()).toEqual([
            'generic.back',
            '0',
            'Esclamativo',
            'Sorriso',
            'Pallone',
            'Cartellino giallo',
            'Cartellino rosso',
            'Altri segnali 3/3'
        ]);
        expect(segment('Sorriso').querySelector('mask image')).not.toBeNull();
        expect(segment('Sorriso').querySelector('rect')).toHaveAttribute('fill', 'currentColor');

        fireEvent.click(segment('Altri segnali 3/3'));
        expect(segmentLabels()[1]).toBe('1');

        fireEvent.click(segment('Altri segnali 1/3'));
        fireEvent.click(segment('7'));
        expect(mocks.sendSignMessage).toHaveBeenCalledWith(7);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('reopens the signs on the first page and steps back with Escape', () => {
        const onClose = vi.fn();

        renderMenu(onClose);
        fireEvent.click(segment('infostand.show.signs'));
        fireEvent.click(segment('Altri segnali 1/3'));
        fireEvent.click(segment('generic.back'));
        fireEvent.click(segment('infostand.show.signs'));
        expect(segmentLabels()[1]).toBe('1');

        fireEvent.keyDown(segment('generic.back'), { key: 'Escape' });
        expect(segmentLabels()[0]).toBe('infostand.link.expressions');

        fireEvent.keyDown(segment('widget.memenu.myclothes'), { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('starts in the club dances when already dancing', () => {
        renderMenu(vi.fn(), true);

        expect(segmentLabels()).toEqual([
            'generic.back',
            'widget.memenu.dance.stop',
            'widget.memenu.dance1',
            'widget.memenu.dance2',
            'widget.memenu.dance3',
            'widget.memenu.dance4'
        ]);
        expect(segment('widget.memenu.dance.stop')).not.toHaveClass('is-disabled');

        fireEvent.click(segment('widget.memenu.dance3'));
        expect(mocks.sendDanceMessage).toHaveBeenCalledWith(3);
    });
});
