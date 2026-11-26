import {
    CreateLinkEvent,
    Dispose,
    DropBounce,
    EaseOut,
    JumpBy,
    Motions,
    NitroToolbarAnimateIconEvent,
    PerkAllowancesMessageEvent,
    PerkEnum,
    Queue,
    Wait,
    YouTubeRoomSettingsEvent
} from '@olympus/renderer';
import { motion, Variants } from 'framer-motion';
import { CSSProperties, FC, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
    DispatchUiEvent,
    GetConfigurationValue,
    getHousekeepingExternalUrl,
    isHousekeepingEnabled,
    LocalizeText,
    localizeWithFallback,
    MessengerIconState,
    OpenMessengerChat,
    setYoutubeRoomEnabled,
    VisitDesktop
} from '../../api';
import dividerImg from '../../assets/images/toolbar/air/divider.png';
import memenuBgImg from '../../assets/images/toolbar/air/memenu-bg.png';
import memenuCircleImg from '../../assets/images/toolbar/air/memenu-circle.png';
import { Flex, LayoutAvatarImageView, LayoutItemCountView } from '../../common';
import { PearPhoneIcons } from '../../common/phone/PearPhoneIcons';
import { closePearPhone, getPearPhoneApp, openPearPhoneApp } from '../../state/pearPhone';
import { GuideToolEvent, SoundboardRoomMessageEvent } from '../../events';
import {
    useAchievements,
    useBuildHeight,
    useFriends,
    useHasPermission,
    useInventoryUnseenTracker,
    useMentionsSnapshot,
    useMessageEvent,
    useMessenger,
    useModTools,
    useNitroEvent,
    useSessionInfo,
    useSoundboard,
    useUiEvent,
    useWiredTools
} from '../../hooks';
import { BottomDockLayout, resolveBottomDockLayout } from './bottomDockLayout';
import { resolveDockScale } from './dockScale';
import { trackKeyboardInset } from './keyboardInset';
import { RADIAL_OUTER_SEATS, RADIAL_SEAT_ORDER, RADIAL_SLOT_SIZE, RADIAL_WIDE_SEATS, RADIAL_WIDE_SLOT_SIZE, resolveRadialDockLayout } from './radialDockLayout';
import { ToolbarItemView } from './ToolbarItemView';
import { MobileSheetView } from './mobile/MobileSheetView';
import { buildMobileSheetGroups } from './mobile/mobileSheetItems';
import { YouTubePlayerView } from './YouTubePlayerView';

const containerVariants: Variants = {
    hidden: { transition: { staggerChildren: 0.015, staggerDirection: -1 } },
    visible: { transition: { staggerChildren: 0.025 } }
};
const itemVariants: Variants = {
    hidden: { opacity: 0, y: 10, scale: 0.8 },
    visible: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 400, damping: 22 } }
};

const shellVariants: Variants = {
    hidden: { opacity: 0, y: 8 },
    visible: { opacity: 1, y: 0 }
};

const SHELL_TRANSITION = { type: 'spring' as const, stiffness: 260, damping: 26 };
const NAV_TRANSITION = { type: 'spring' as const, stiffness: 300, damping: 28 };
const RADIAL_ICON_PATTERN = /\bicon-([a-z0-9-]+)/i;

const radialIconName = (satellite: HTMLElement): string => {
    const icon = satellite.querySelector('[class*="icon-"]');

    return icon ? (RADIAL_ICON_PATTERN.exec(icon.className)?.[1] ?? '') : '';
};

const radialSeatRank = (satellite: HTMLElement): number => {
    const rank = RADIAL_SEAT_ORDER.indexOf(radialIconName(satellite));

    return rank < 0 ? RADIAL_SEAT_ORDER.length : rank;
};

/* Mirrors the `.tb-slot:has(.icon-*)` rules in FlatChrome.css that grow the wide circles. */
const radialSeatSize = (satellite: HTMLElement): number => (RADIAL_WIDE_SEATS.includes(radialIconName(satellite)) ? RADIAL_WIDE_SLOT_SIZE : RADIAL_SLOT_SIZE);

export const ToolbarView: FC<{ isInRoom: boolean }> = (props) => {
    const { isInRoom } = props;
    const [isTouchLayout, setIsTouchLayout] = useState(false);
    // The fan is a gesture, not a preference: every session starts closed.
    const [radialOpen, setRadialOpen] = useState(false);
    const [faceFactor, setFaceFactor] = useState(() => resolveDockScale(window.innerHeight, window.devicePixelRatio).faceFactor);
    const [dockLayout, setDockLayout] = useState<BottomDockLayout>({ chatRaised: false, chatBottom: 7 });
    const [useGuideTool, setUseGuideTool] = useState(false);
    const [youtubeEnabled, setYoutubeEnabled] = useState(false);
    const [soundboardPulse, setSoundboardPulse] = useState(false);
    const soundboardPulseTimerRef = useRef<number | null>(null);
    const leftDockRef = useRef<HTMLDivElement>(null);
    const rightDockRef = useRef<HTMLDivElement>(null);
    const leftShellRef = useRef<HTMLDivElement>(null);
    const { userFigure = null } = useSessionInfo();
    const { getFullCount = 0 } = useInventoryUnseenTracker();
    const { getTotalUnseen = 0 } = useAchievements();
    const { requests = [] } = useFriends();
    const { iconState = MessengerIconState.HIDDEN } = useMessenger();
    const { unreadCount: mentionsUnread = 0 } = useMentionsSnapshot();
    // The mobile chips are strings built inside a memo: a language pack that lands later must rebuild them.
    const [localizationVersion, setLocalizationVersion] = useState(0);

    useEffect(() => {
        const refreshLocalization = () => setLocalizationVersion((value) => value + 1);

        window.addEventListener('nitro-localization-updated', refreshLocalization);

        return () => window.removeEventListener('nitro-localization-updated', refreshLocalization);
    }, []);

    const mentionsEnabled = useMemo(() => GetConfigurationValue<boolean>('mentions_ui.enabled', true), []);
    const buildersClubEnabled = useMemo(
        () => GetConfigurationValue<boolean>('buildersclub.enabled', GetConfigurationValue<boolean>('toolbar.buildersclub.enabled', true)),
        []
    );
    const fortuneWheelEnabled = useMemo(() => GetConfigurationValue<boolean>('toolbar.fortunewheel.enabled', true), []);
    const { openMonitor, showToolbarButton } = useWiredTools();
    const { enabled: soundboardEnabled, reset: resetSoundboard } = useSoundboard();
    const { available: buildHeightAvailable, toggle: toggleBuildHeight } = useBuildHeight();
    const isMod = useHasPermission('acc_supporttool');
    const isHk = useHasPermission('acc_housekeeping');
    const hkEnabled = useMemo(() => isHousekeepingEnabled(), []);
    const hkExternalUrl = useMemo(() => getHousekeepingExternalUrl(), []);
    const openHousekeeping = () => {
        if (hkExternalUrl) {
            window.open(hkExternalUrl, '_blank', 'noopener');

            return;
        }

        CreateLinkEvent('housekeeping/toggle');
    };
    const { tickets = [] } = useModTools();
    const openTicketsCount = useMemo(() => (isMod ? tickets.filter((ticket) => ticket && ticket.state === 1).length : 0), [isMod, tickets]);
    // The closed hub carries one total; once open, each bubble shows its own count.
    const hubUnseenCount = getTotalUnseen + getFullCount + openTicketsCount;
    const visibilityVariant = 'visible';
    const touchLayout = isTouchLayout;
    const desktopBlockClasses = touchLayout ? 'hidden' : 'block';
    const desktopFlexClasses = touchLayout ? 'hidden' : 'flex';
    const storiesEnabled = useMemo(() => GetConfigurationValue<boolean>('toolbar.stories.enabled', false), []);
    // On touch the frame sits 34px over the layout bottom; while the on-screen keyboard
    // is up (keyboardInset.ts) it hugs the keys instead, since the dock gap below is
    // covered anyway and a landscape keyboard leaves barely 100px of room.
    const chatFrameStyle = useMemo<CSSProperties>(() => {
        if (touchLayout) return { bottom: 'max(34px, var(--keyboard-inset, 0px) + 6px)' };

        return { bottom: `${dockLayout.chatBottom}px` };
    }, [dockLayout.chatBottom, touchLayout]);

    const railMaxWidthClass = isInRoom && !dockLayout.chatRaised ? 'max-w-[calc(50vw-329px)]' : 'max-w-[calc(50vw-12px)]';
    const leftNavVariants = useMemo<Variants>(
        () => ({
            hidden: { opacity: 0, x: isInRoom ? -10 : 0, y: isInRoom ? 0 : 8, pointerEvents: 'none' },
            visible: { opacity: 1, x: 0, y: 0, pointerEvents: 'auto' }
        }),
        [isInRoom]
    );
    const rightNavVariants = useMemo<Variants>(
        () => ({
            hidden: { opacity: 0, x: 10, pointerEvents: 'none' },
            visible: { opacity: 1, x: 0, pointerEvents: 'auto' }
        }),
        []
    );

    useMessageEvent<YouTubeRoomSettingsEvent>(YouTubeRoomSettingsEvent, (event) => {
        const enabled = event.getParser().youtubeEnabled;
        setYoutubeEnabled(enabled);
        setYoutubeRoomEnabled(enabled);
    });

    useUiEvent<SoundboardRoomMessageEvent>(SoundboardRoomMessageEvent.ROOM_MESSAGE, () => {
        setSoundboardPulse(true);
        if (soundboardPulseTimerRef.current !== null) window.clearTimeout(soundboardPulseTimerRef.current);
        soundboardPulseTimerRef.current = window.setTimeout(() => {
            setSoundboardPulse(false);
            soundboardPulseTimerRef.current = null;
        }, 700);
    });

    useEffect(
        () => () => {
            if (soundboardPulseTimerRef.current !== null) window.clearTimeout(soundboardPulseTimerRef.current);
        },
        []
    );

    useEffect(() => {
        if (!isInRoom) {
            setYoutubeEnabled(false);
            setYoutubeRoomEnabled(false);
            resetSoundboard();
        }
    }, [isInRoom, resetSoundboard]);

    useEffect(() => {
        const query = window.matchMedia('(pointer: coarse), (hover: none)');
        const updateTouchLayout = () => setIsTouchLayout(query.matches);

        updateTouchLayout();
        query.addEventListener('change', updateTouchLayout);

        return () => query.removeEventListener('change', updateTouchLayout);
    }, []);

    useEffect(() => (touchLayout ? trackKeyboardInset() : undefined), [touchLayout]);

    /* Overrides the CSS fallback on :root with the snapped value, so the hub face
       and the friends sphere land on whole device pixels (dockScale.ts). */
    useLayoutEffect(() => {
        const root = document.documentElement;
        const apply = () => {
            const dockScale = resolveDockScale(window.innerHeight, window.devicePixelRatio);

            root.style.setProperty('--tb-dock-scale', `${dockScale.scale}`);
            setFaceFactor(dockScale.faceFactor);
        };

        /* Moving the window to a monitor with another scaling changes the ratio
           without a resize event; the media query fires exactly then. */
        let ratioQuery: MediaQueryList | null = null;
        const onRatioChange = () => {
            apply();
            watchRatio();
        };
        const watchRatio = () => {
            ratioQuery?.removeEventListener('change', onRatioChange);
            ratioQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
            ratioQuery.addEventListener('change', onRatioChange);
        };

        apply();
        watchRatio();
        window.addEventListener('resize', apply);

        return () => {
            window.removeEventListener('resize', apply);
            ratioQuery?.removeEventListener('change', onRatioChange);
            root.style.removeProperty('--tb-dock-scale');
        };
    }, []);

    useLayoutEffect(() => {
        const shell = leftShellRef.current;

        if (!shell) return;

        const applyRadialGeometry = () => {
            const satellites = Array.from(shell.children)
                .filter(
                    (node): node is HTMLElement =>
                        node instanceof HTMLElement && node.classList.contains('tb-slot') && !node.classList.contains('tb-slot-memenu')
                )
                .sort((a, b) => radialSeatRank(a) - radialSeatRank(b));
            const outerCount = satellites.filter((satellite) => RADIAL_OUTER_SEATS.includes(radialIconName(satellite))).length;
            const layout = resolveRadialDockLayout(satellites.map(radialSeatSize), outerCount);

            shell.style.setProperty('--tb-radial-width', `${layout.width}px`);
            shell.style.setProperty('--tb-radial-height', `${layout.height}px`);
            shell.style.setProperty('--tb-closed-width', `${layout.closedWidth}px`);
            shell.style.setProperty('--tb-closed-height', `${layout.closedHeight}px`);
            shell.style.setProperty('--tb-hub-left', `${layout.hubLeft}px`);
            shell.style.setProperty('--tb-hub-bottom', `${layout.hubBottom}px`);
            shell.style.setProperty('--tb-hub-cx', `${layout.hubCenterX}px`);
            shell.style.setProperty('--tb-hub-cy', `${layout.hubCenterY}px`);
            shell.style.setProperty('--tb-count', `${satellites.length}`);

            satellites.forEach((satellite, index) => {
                const slot = layout.slots[index];

                if (!slot) return;

                satellite.style.setProperty('--tb-angle', `${slot.angle}deg`);
                satellite.style.setProperty('--tb-radius', `${slot.radius}px`);
                satellite.style.setProperty('--tb-index', `${index}`);
            });
        };

        applyRadialGeometry();

        const observer = new MutationObserver(applyRadialGeometry);

        observer.observe(shell, { childList: true });

        return () => observer.disconnect();
    }, [radialOpen, touchLayout, isInRoom]);

    useLayoutEffect(() => {
        if (touchLayout || !isInRoom) return;

        const leftDock = leftDockRef.current;
        const rightDock = rightDockRef.current;

        if (!leftDock || !rightDock) return;

        let frame = 0;

        const applyMeasurement = () => {
            const leftRect = leftDock.getBoundingClientRect();
            const rightRect = rightDock.getBoundingClientRect();
            const leftEdge = leftRect.left + Math.max(leftRect.width, leftDock.scrollWidth);
            const rightEdge = rightRect.right - Math.max(rightRect.width, rightDock.scrollWidth);
            const next = resolveBottomDockLayout({
                viewportWidth: window.innerWidth,
                leftEdge,
                rightEdge
            });

            setDockLayout((previous) => (previous.chatRaised === next.chatRaised && previous.chatBottom === next.chatBottom ? previous : next));
        };

        const measure = () => {
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(applyMeasurement);
        };

        applyMeasurement();

        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);

        observer?.observe(leftDock);
        observer?.observe(rightDock);
        observer?.observe(document.body);
        window.addEventListener('resize', measure);

        return () => {
            window.cancelAnimationFrame(frame);
            observer?.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [
        buildHeightAvailable,
        buildersClubEnabled,
        fortuneWheelEnabled,
        hkEnabled,
        iconState,
        isHk,
        isInRoom,
        isMod,
        mentionsEnabled,
        showToolbarButton,
        soundboardEnabled,
        touchLayout,
        youtubeEnabled
    ]);

    const openYouTubePlayer = () => window.dispatchEvent(new CustomEvent('youtube:toggle'));
    const togglePearPhone = () => (getPearPhoneApp() === 'none' ? openPearPhoneApp('home') : closePearPhone());

    const mobileSheetGroups = useMemo(
        () =>
            touchLayout
                ? buildMobileSheetGroups({
                      isInRoom,
                      gamesEnabled: !!GetConfigurationValue('game.center.enabled'),
                      storiesEnabled: !isInRoom && storiesEnabled,
                      fortuneWheelEnabled,
                      buildersClubEnabled,
                      mentionsEnabled,
                      messengerVisible: iconState === MessengerIconState.SHOW || iconState === MessengerIconState.UNREAD,
                      wiredAvailable: showToolbarButton,
                      youtubeAvailable: youtubeEnabled,
                      soundboardAvailable: soundboardEnabled,
                      buildHeightAvailable,
                      isMod,
                      isHousekeeper: isHk && hkEnabled,
                      unseenAchievements: getTotalUnseen,
                      unseenInventory: getFullCount,
                      friendRequests: requests.length,
                      mentionsUnread,
                      openTickets: openTicketsCount,
                      actions: {
                          visitDesktop: () => VisitDesktop(),
                          link: (link) => CreateLinkEvent(link),
                          openMessenger: () => OpenMessengerChat(),
                          openWired: openMonitor,
                          openYouTube: openYouTubePlayer,
                          toggleBuildHeight,
                          openHousekeeping
                      }
                  })
                : [],
        [
            touchLayout,
            localizationVersion,
            isInRoom,
            storiesEnabled,
            fortuneWheelEnabled,
            buildersClubEnabled,
            mentionsEnabled,
            iconState,
            showToolbarButton,
            youtubeEnabled,
            soundboardEnabled,
            buildHeightAvailable,
            isMod,
            isHk,
            hkEnabled,
            getTotalUnseen,
            getFullCount,
            requests.length,
            mentionsUnread,
            openTicketsCount,
            openMonitor,
            toggleBuildHeight
        ]
    );

    useMessageEvent<PerkAllowancesMessageEvent>(PerkAllowancesMessageEvent, (event) => {
        setUseGuideTool(event.getParser().isAllowed(PerkEnum.USE_GUIDE_TOOL));
    });

    useNitroEvent<NitroToolbarAnimateIconEvent>(NitroToolbarAnimateIconEvent.ANIMATE_ICON, (event) => {
        const animationIconToToolbar = (iconName: string, image: HTMLImageElement, x: number, y: number) => {
            const target = document.body.getElementsByClassName(iconName)[0] as HTMLElement;

            if (!target) return;

            image.className = 'toolbar-icon-animation';
            image.style.visibility = 'visible';
            image.style.left = x + 'px';
            image.style.top = y + 'px';

            document.body.append(image);

            const targetBounds = target.getBoundingClientRect();
            const imageBounds = image.getBoundingClientRect();
            const left = imageBounds.x - targetBounds.x;
            const top = imageBounds.y - targetBounds.y;
            const squared = Math.sqrt(left * left + top * top);
            const wait = 500 - Math.abs((1 / squared) * 100 * 500 * 0.5);
            const height = 20;
            const motionName = `ToolbarBouncing[${iconName}]`;

            if (!Motions.getMotionByTag(motionName)) {
                Motions.runMotion(new Queue(new Wait(wait + 8), new DropBounce(target, 400, 12))).tag = motionName;
            }

            const motion = new Queue(
                new EaseOut(new JumpBy(image, wait, targetBounds.x - imageBounds.x + height, targetBounds.y - imageBounds.y, 100, 1), 1),
                new Dispose(image)
            );

            Motions.runMotion(motion);
        };

        animationIconToToolbar('icon-inventory', event.image, event.x, event.y);
    });

    return (
        <>
            {youtubeEnabled && <YouTubePlayerView />}

            {isInRoom && (
                <div
                    data-chat-raised={dockLayout.chatRaised ? 'true' : 'false'}
                    style={chatFrameStyle}
                    className={`tb-frame absolute left-1/2 -translate-x-1/2 z-[71] flex h-[38px] w-[640px] max-w-[95vw] items-center p-0 pointer-events-none`}
                >
                    <Flex
                        alignItems="center"
                        justifyContent="center"
                        className="pointer-events-auto h-full w-full min-w-0 flex-1"
                        id="toolbar-chat-input-container"
                    />
                </div>
            )}

            <motion.div
                initial="visible"
                animate={visibilityVariant}
                variants={shellVariants}
                transition={SHELL_TRANSITION}
                className={`nitro-toolbar nitro-toolbar-hobba absolute bottom-0 left-0 right-0 z-[70] h-[46px] ${desktopBlockClasses}`}
            />

            <motion.div
                ref={leftDockRef}
                initial="visible"
                animate={visibilityVariant}
                variants={leftNavVariants}
                transition={NAV_TRANSITION}
                className={`tb-nav-clip absolute bottom-0 left-0 z-[71] h-[46px] ${railMaxWidthClass} items-center ${desktopFlexClasses}`}
            >
                <motion.div
                    ref={leftShellRef}
                    variants={containerVariants}
                    className={`tb-open-shell tb-radial ${radialOpen ? 'tb-radial-open' : 'tb-radial-closed'} flex h-[46px] max-w-full items-start overflow-visible bg-transparent`}
                >
                    <motion.div variants={itemVariants} className="tb-slot">
                        {isInRoom ? (
                            <ToolbarItemView icon="habbo" onClick={() => VisitDesktop()} className="tb-icon" />
                        ) : (
                            <ToolbarItemView icon="house" onClick={() => CreateLinkEvent('navigator/goto/home')} className="tb-icon" />
                        )}
                    </motion.div>
                    <motion.div variants={itemVariants} className="tb-slot">
                        <ToolbarItemView icon="rooms" onClick={() => CreateLinkEvent('navigator/toggle')} className="tb-icon" />
                    </motion.div>
                    <motion.div variants={itemVariants} className="relative tb-slot">
                        <ToolbarItemView icon="progression" onClick={() => CreateLinkEvent('achievements/toggle')} className="tb-icon" />
                        {getTotalUnseen > 0 && <LayoutItemCountView skin="flat" count={getTotalUnseen} className="-right-1 -top-1" />}
                    </motion.div>
                    {GetConfigurationValue('game.center.enabled') && (
                        <motion.div variants={itemVariants} className="tb-slot">
                            <ToolbarItemView icon="game" onClick={() => CreateLinkEvent('games/toggle')} className="tb-icon" />
                        </motion.div>
                    )}
                    {!isInRoom && storiesEnabled && (
                        <motion.div variants={itemVariants} className="tb-slot">
                            <ToolbarItemView icon="stories" onClick={() => CreateLinkEvent('stories/toggle')} className="tb-icon" />
                        </motion.div>
                    )}
                    <motion.div variants={itemVariants} className="tb-slot">
                        <ToolbarItemView icon="catalog" onClick={() => CreateLinkEvent('catalog/toggle/normal')} className="tb-icon" />
                    </motion.div>
                    {buildersClubEnabled && (
                        <motion.div variants={itemVariants} className="tb-slot">
                            <ToolbarItemView icon="buildersclub" onClick={() => CreateLinkEvent('builders-tool/toggle')} className="tb-icon" />
                        </motion.div>
                    )}
                    <motion.div variants={itemVariants} className="relative tb-slot tb-slot-inventory">
                        <ToolbarItemView icon="inventory" onClick={() => CreateLinkEvent('inventory/toggle')} className="tb-icon" />
                        {getFullCount > 0 && <LayoutItemCountView skin="flat" count={getFullCount} className="-right-1 top-0" />}
                    </motion.div>
                    <motion.div variants={itemVariants} className="relative tb-slot tb-slot-tall tb-slot-memenu">
                        <img src={memenuBgImg} alt="" className="tb-memenu-bg" />
                        <motion.div
                            className="tb-memenu-avatar"
                            aria-label={localizeWithFallback('toolbar.icons.toggle', 'Show/hide icons')}
                            onClick={(event) => {
                                setRadialOpen((value) => !value);
                                event.stopPropagation();
                            }}
                        >
                            <LayoutAvatarImageView airMeMenu={true} direction={2} figure={userFigure} pixelScale={faceFactor} />
                        </motion.div>
                        <img src={memenuCircleImg} alt="" className="tb-memenu-circle" />
                        {!radialOpen && hubUnseenCount > 0 && <LayoutItemCountView skin="flat" count={hubUnseenCount} className="tb-hub-badge" />}
                    </motion.div>
                    <motion.div variants={itemVariants} className="tb-slot">
                        <ToolbarItemView
                            icon="me-badge-creator"
                            title={localizeWithFallback('toolbar.icon.label.badge_creator', 'Badge creator')}
                            onClick={() => CreateLinkEvent('badge-creator/toggle')}
                            className="tb-icon"
                        />
                    </motion.div>
                    <motion.div variants={itemVariants} className="tb-slot">
                        <ToolbarItemView
                            icon="me-forums"
                            title={localizeWithFallback('toolbar.icon.label.forums', 'Forums')}
                            onClick={() => CreateLinkEvent('groupforum/toggle')}
                            className="tb-icon"
                        />
                    </motion.div>
                    {GetConfigurationValue('guides.enabled') && useGuideTool && (
                        <motion.div variants={itemVariants} className="tb-slot">
                            <ToolbarItemView
                                icon="me-helper-tool"
                                title={LocalizeText('guide.help.guide.tool.title')}
                                onClick={() => DispatchUiEvent(new GuideToolEvent(GuideToolEvent.TOGGLE_GUIDE_TOOL))}
                                className="tb-icon"
                            />
                        </motion.div>
                    )}
                    {isInRoom && showToolbarButton && (
                        <motion.div variants={itemVariants} className="tb-slot tb-slot-tall">
                            <ToolbarItemView icon="wired-tools" onClick={openMonitor} className="tb-icon" />
                        </motion.div>
                    )}
                    {isInRoom && (
                        <motion.div variants={itemVariants} className="tb-slot tb-slot-tall">
                            <ToolbarItemView icon="pearphone" onClick={togglePearPhone} className="tb-icon">
                                <PearPhoneIcons.Phone />
                            </ToolbarItemView>
                        </motion.div>
                    )}
                    <img src={dividerImg} alt="" className="tb-divider" />
                    {fortuneWheelEnabled && (
                        <motion.div variants={itemVariants} className="tb-slot">
                            <ToolbarItemView icon="fortune-wheel" onClick={() => CreateLinkEvent('fortune-wheel/toggle')} className="tb-icon" />
                        </motion.div>
                    )}
                    {isInRoom && youtubeEnabled && (
                        <motion.div variants={itemVariants} className="tb-slot">
                            <ToolbarItemView icon="youtube" onClick={openYouTubePlayer} className="tb-icon" />
                        </motion.div>
                    )}
                    {isInRoom && soundboardEnabled && (
                        <motion.div variants={itemVariants} className="tb-slot">
                            <ToolbarItemView
                                icon="soundboard"
                                onClick={() => CreateLinkEvent('soundboard/toggle')}
                                className={`tb-icon ${soundboardPulse ? 'animate-pulse' : ''}`}
                            />
                        </motion.div>
                    )}
                    {isInRoom && buildHeightAvailable && (
                        <motion.div variants={itemVariants} className="tb-slot">
                            <ToolbarItemView icon="buildheight" onClick={toggleBuildHeight} className="tb-icon" />
                        </motion.div>
                    )}
                    {isMod && (
                        <motion.div variants={itemVariants} className="relative tb-slot">
                            <ToolbarItemView icon="modtools" onClick={() => CreateLinkEvent('mod-tools/toggle')} className="tb-icon" />
                            {openTicketsCount > 0 && <LayoutItemCountView skin="flat" count={openTicketsCount} className="-right-1 -top-1" />}
                        </motion.div>
                    )}
                    {isHk && hkEnabled && (
                        <motion.div variants={itemVariants} className="tb-slot">
                            <ToolbarItemView icon="housekeeping" onClick={openHousekeeping} className="tb-icon" />
                        </motion.div>
                    )}
                </motion.div>
            </motion.div>
            <motion.div
                ref={rightDockRef}
                initial="visible"
                animate={visibilityVariant}
                variants={rightNavVariants}
                transition={NAV_TRANSITION}
                className={`tb-nav-clip absolute bottom-0 z-[71] h-[46px] ${railMaxWidthClass} items-center ${desktopFlexClasses} ${isInRoom ? 'right-0' : 'right-3'}`}
            >
                {/* The whole right side is the friends sphere: friends, chat
                     and requests live in FriendsDockView, rendered here. */}
                <div className={`h-full shrink-0 ${desktopBlockClasses}`} id="toolbar-friend-bar-container-desktop" />
            </motion.div>
            {touchLayout && <MobileSheetView groups={mobileSheetGroups} isInRoom={isInRoom} />}
        </>
    );
};
