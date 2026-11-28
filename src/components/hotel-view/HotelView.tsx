import type { IHotelViewLandingScene, IHotelViewLandingSlot } from '@olympus/renderer';
import {
    CreateLinkEvent,
    GetSessionDataManager,
    HotelViewLandingEvent,
    HotelViewLandingRequestComposer,
    HotelViewLandingResetVotesComposer,
    HotelViewLandingSaveComposer,
    HotelViewLandingSaveSceneComposer,
    HotelViewLandingVoteComposer
} from '@olympus/renderer';
import { CSSProperties, FC, FormEvent, PointerEvent, useEffect, useRef, useState } from 'react';
import { BrandText, GetConfigurationValue, SendMessageComposer } from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useMessageEvent } from '../../hooks';
import type { CodedError } from '../../api/badges/CustomBadgeApi';
import { freeReceptionImageName, loadReceptionImages, RECEPTION_UPLOAD_ACCEPT, receptionImageFileName, type ReceptionImageFolder, receptionImageName, receptionImageTemplate, SCENE_IMAGE_FIELDS, type SceneImageField, withReceptionImage } from './receptionImages';
import { requestReceptionFolder, uploadReceptionImage } from './receptionImagesApi';
import { AVATAR_ANIMATIONS, AVATAR_DIRECTIONS } from './avatarAnimation';
import { HotelViewAvatar } from './HotelViewAvatar';
import { clampHallOfFameCount, defaultHallOfFameSlot, HALL_OF_FAME_DEFAULT_COUNT, HALL_OF_FAME_SLOTS, type HallOfFameSlotLayout, parseHallOfFameLayout, serializeHallOfFameLayout } from './hallOfFameLayout';
import { type HotelViewSceneLayer, isScenePositionPlaced, SCENE_HEIGHT, SCENE_LAYER_DEFAULTS, SCENE_POSITION_MAX_X, SCENE_POSITION_MAX_Y, SCENE_POSITION_MIN_X, SCENE_POSITION_MIN_Y, SCENE_WIDTH, scenePositionFromBox, scenePositionStyle } from './scenePosition';
import { defaultSceneBackground, GRADIENT_PRESETS, parseSceneBackground, type SceneBackground, type SceneBackgroundKind, sceneBackgroundImage, serializeSceneBackground, SOLID_PRESETS } from './sceneBackground';
import { activeScheduleIndex, formatClockTime, type HotelClockSync, hotelMinutesOfDay, nextScheduleWindow, parseSceneSchedule, resolveScheduledBackground, type SceneScheduleWindow, serializeSceneSchedule } from './sceneSchedule';
import { HotelViewSceneImage } from './HotelViewSceneImage';
import { spriteBaseFactor } from './sharpRaster';
import { snapStageOffset } from './stageScale';

interface HotelViewLandingData {
    canEdit: boolean;
    scene: IHotelViewLandingScene;
    slots: IHotelViewLandingSlot[];
}

interface HotelViewVoteOption { id: number; label: string; badgeCode?: string; furniId?: number; currencyType?: number; currencyAmount?: number }

interface HotelViewGoalReward { badgeCode?: string; furniId?: number; currencyType?: number; currencyAmount?: number }

type HotelViewGoalMetric = 'respects' | 'online_hours' | 'achievement_score' | 'members' | 'votes' | 'online_now';

interface HotelViewGoalConfig {
    metric: HotelViewGoalMetric;
    target: number;
    endsAt?: string;
    reward?: HotelViewGoalReward;
}

interface HotelViewSlotConfig {
    positionX?: number;
    positionY?: number;
    secondaryButtonText?: string;
    secondaryLink?: string;
    endsAt?: string;
    catalogPage?: string;
    featuredSlot?: number;
    useServerLTD?: boolean;
    userVote?: number;
    voteOptions?: HotelViewVoteOption[];
    voteCounts?: Record<string, number>;
    goal?: HotelViewGoalConfig;
    goalProgress?: number;
}

interface HotelViewSlotDrag {
    slotId: number;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
}

// A scene layer, or `hof:N`: the Hall of Fame avatar of rank N placed on the artwork. Only
// the own avatar and the ranks are dragged; the artwork is positioned from the scene editor,
// where its handles sat under the stage or off the screen.
type HotelViewSceneDragTarget = HotelViewSceneLayer | `hof:${number}`;
const hallOfFameRank = (target: HotelViewSceneDragTarget) => (target.startsWith('hof:') ? Number(target.slice(4)) : -1);
type HotelViewSceneImage = Exclude<HotelViewSceneLayer, 'avatar'>;

const SCENE_IMAGES: Array<{ image: HotelViewSceneImage; label: string }> = [
    { image: 'left', label: 'Left image' },
    { image: 'right', label: 'Right image' },
    { image: 'drape', label: 'Drape' }
];
const SCENE_SCALE_MIN = 10;
const SCENE_SCALE_MAX = 400;

interface HotelViewSceneDrag {
    target: HotelViewSceneDragTarget;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
}

const HOTEL_VIEW_WIDTH = SCENE_WIDTH;
const HOTEL_VIEW_HEIGHT = SCENE_HEIGHT;
const EMPTY_SCENE: IHotelViewLandingScene = { backgroundUrl: '', leftUrl: '', rightUrl: '', drapeUrl: '', leftX: -1, leftY: -1, rightX: -1, rightY: -1, drapeX: -1, drapeY: -1, hallOfFameX: -1, hallOfFameY: -1, hallOfFameEnabled: false, hallOfFameMode: 'latest_registered', hallOfFameCurrencyType: 0, hallOfFameUsers: [], leftScale: 100, rightScale: 100, drapeScale: 100, avatarX: -1, avatarY: -1, avatarScale: 100, avatarDirection: 2, avatarAnimation: '', hallOfFameLayout: '', backgroundSchedule: '', hallOfFameCount: HALL_OF_FAME_DEFAULT_COUNT };
const HOTEL_VIEW_ACTIONS = [
    { value: 'catalog/open', label: 'Open catalogue' },
    { value: 'catalog/open/credits', label: 'Open credits catalogue' },
    { value: 'navigator/show', label: 'Open navigator' },
    { value: 'navigator/search/hotel_view', label: 'Find rooms' },
    { value: 'navigator/create', label: 'Create room' },
    { value: 'navigator/goto/home', label: 'Go to home room' },
    { value: 'avatar-editor/show', label: 'Open avatar editor' },
    { value: 'games/toggle', label: 'Open games' },
    { value: 'help/show', label: 'Open help' },
    { value: 'chat-history/show', label: 'Open chat history' },
    { value: 'achievements/show', label: 'Open achievements' }
] as const;
const CUSTOM_ACTION = '__custom__';
const GOAL_METRICS: Array<{ value: HotelViewGoalMetric; label: string; unit: string }> = [
    { value: 'respects', label: 'Respects received hotel-wide', unit: 'respects' },
    { value: 'online_hours', label: 'Hours spent online (all users)', unit: 'hours' },
    { value: 'achievement_score', label: 'Total achievement score', unit: 'points' },
    { value: 'members', label: 'Registered members', unit: 'members' },
    { value: 'votes', label: 'Votes cast on this goal', unit: 'votes' },
    { value: 'online_now', label: 'Users online at the same time', unit: 'online' }
];
const DEFAULT_GOAL: HotelViewGoalConfig = { metric: 'respects', target: 1000 };
const defaultVoteOptions = (): HotelViewVoteOption[] => [{ id: 1, label: 'Vote option 1' }, { id: 2, label: 'Vote option 2' }];
const LTD_COUNTDOWN_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACIAAAAlCAMAAAAQnMtIAAAAPFBMVEX///8AAABYXl+zxs3d6u1IT1IAAACxu75HS0zR3eEqMDY5P0Lr8vSPnqRoeYeosbQ/Q1Oep89DR0hUWFqc27bXAAAAAnRSTlMAAHaTzTgAAAELSURBVHhehdTZbsQwCAXQDJuzztL+/78WrphWaBpyH0wsHwnkRJkmu4iLbZvnDZkjKNhmbDJVJVKEIij6G5AzUwmLoLBEWGPxFMJCUdIopymEid7Wg/JHvnUNojCwRMKMZVX9QiNag4RJSzFPLLRmoydOYNLGPDHzs8yiMGmdOI+lEpyBqJOcuRBEBIRFcmYqpN5hzkyzEwJBPu9QQYgK4dyHiUcQNyX1neLqLoxNYscY4yh574fHbpPty7Lv+1KS+zgQbySC0bgEe1SQ3gyQ1oD05nDCvQFpDcjC91NzZ344iSex/xImG71Oe71EQJATk/fSG5DeoFFvQHoD0hqQ8n1E6vfzsOt/3e0H5XQXxtNRv3EAAAAASUVORK5CYII=';
const SLOT_WIDGET_TYPES: Array<{ value: IHotelViewLandingSlot['type']; label: string; title: string; body: string; buttonText: string; link: string }> = [
    { value: 'bonus', label: 'Bonus Bag', title: 'Bonus Bag', body: '', buttonText: 'Get Credits', link: 'catalog/open/credits' },
    { value: 'promotion', label: 'Promotion', title: 'Promotion', body: '', buttonText: 'Learn more', link: '' },
    { value: 'catalogpromo', label: 'Catalog promotion', title: 'What\'s new?', body: 'Check out the latest furni, offers and activities.', buttonText: 'Open Catalogue', link: 'catalog/open' },
    { value: 'catalogpromosmall', label: 'Catalog promotion (small)', title: 'New in the catalogue', body: 'Discover the latest additions to the catalogue.', buttonText: 'Open Catalogue', link: 'catalog/open' },
    { value: 'expiringcatalogpage', label: 'Expiring catalog page', title: 'Limited offer', body: 'This offer is only available for a limited time.', buttonText: 'Open Catalogue', link: 'catalog/open' },
    { value: 'expiringcatalogpagesmall', label: 'Expiring catalog page (small)', title: 'Limited offer', body: 'This offer is only available for a limited time.', buttonText: 'Open Catalogue', link: 'catalog/open' },
    { value: 'communitygoal', label: 'Community goal / vote', title: 'Community goal', body: 'Work together with the community and vote for your favourite.', buttonText: 'View goal', link: '' },
    { value: 'dailyquest', label: 'Daily quest', title: 'Daily quest', body: 'Complete today\'s quest to earn your reward.', buttonText: 'Open achievements', link: 'achievements/show' },
    { value: 'nextlimitedrarecountdown', label: 'Limited rare countdown', title: 'Next limited rare', body: 'A new limited rare is coming soon.', buttonText: 'Open Catalogue', link: 'catalog/open' },
    { value: 'achievementcompetition_hall_of_fame', label: 'Achievement competition: hall of fame', title: 'Hall of fame', body: 'See the top achievement competitors.', buttonText: 'Open achievements', link: 'achievements/show' },
    { value: 'achievementcompetition_prizes', label: 'Achievement competition: prizes', title: 'Competition prizes', body: 'See the rewards for this achievement competition.', buttonText: 'Open achievements', link: 'achievements/show' },
    { value: 'habbotalentspromo', label: 'Habbo Talents promo', title: 'Habbo Talents', body: 'Learn more about Habbo Talents.', buttonText: 'Open Help', link: 'help/show' },
    { value: 'habbowaypromo', label: 'Habbo Way promo', title: 'Habbo Way', body: 'Learn how to make the hotel a better place.', buttonText: 'Open Help', link: 'help/show' },
    { value: 'safetyquizpromo', label: 'Safety quiz promo', title: 'Safety quiz', body: 'Take the safety quiz and learn how to stay safe.', buttonText: 'Open Help', link: 'help/show' },
    { value: 'habbomoderationpromo', label: 'Moderation promo', title: 'Hotel moderation', body: 'Learn more about hotel moderation and safety.', buttonText: 'Open Help', link: 'help/show' }
];

const parseSlotConfig = (configJson: string): HotelViewSlotConfig => {
    try {
        const parsed = JSON.parse(configJson);

        return parsed && typeof parsed === 'object' ? parsed as HotelViewSlotConfig : {};
    } catch {
        return {};
    }
};

const serializeSlotConfig = (config: HotelViewSlotConfig) => JSON.stringify(config);

const withoutUserVote = (configJson: string) => {
    const { userVote: _userVote, ...config } = parseSlotConfig(configJson);

    return serializeSlotConfig(config);
};

const toDateTimeLocalValue = (value: string | undefined) => {
    if (!value) return '';

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) return value.slice(0, 16);

    const offsetDate = new Date(date.getTime() - (date.getTimezoneOffset() * 60000));

    return offsetDate.toISOString().slice(0, 16);
};

const toEditableCountdownValue = (value: string | undefined) => {
    const localValue = toDateTimeLocalValue(value);

    return localValue ? `${localValue.slice(8, 10)}/${localValue.slice(5, 7)}/${localValue.slice(0, 4)} ${localValue.slice(11, 16)}` : '';
};

const parseEditableCountdownValue = (value: string) => {
    const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/);

    if (!match) return null;

    const [, day, month, year, hour, minute] = match;
    const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));

    if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day) || date.getHours() !== Number(hour) || date.getMinutes() !== Number(minute)) return null;

    return `${year}-${month}-${day}T${hour}:${minute}`;
};

const getDefaultConfig = (type: IHotelViewLandingSlot['type']): HotelViewSlotConfig => {
    const tomorrow = () => new Date(Date.now() + 86400000).toISOString().slice(0, 16);

    switch (type) {
        case 'communitygoal': return { goal: { ...DEFAULT_GOAL } };
        case 'nextlimitedrarecountdown': return { useServerLTD: true };
        case 'expiringcatalogpage':
        case 'expiringcatalogpagesmall': return { endsAt: tomorrow() };
        case 'dailyquest': return { secondaryButtonText: 'Skip quest', secondaryLink: 'achievements/show' };
        case 'achievementcompetition_hall_of_fame': return { secondaryButtonText: 'View prizes', secondaryLink: 'achievements/show' };
        case 'habbowaypromo': return { secondaryButtonText: 'Open help', secondaryLink: 'help/show' };
        default: return {};
    }
};

const getSecondsRemaining = (endsAt: string | undefined, now: number) => {
    const timestamp = endsAt ? Date.parse(endsAt) : Number.NaN;

    return Number.isFinite(timestamp) ? Math.max(0, Math.ceil((timestamp - now) / 1000)) : null;
};

const formatCountdown = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    return `${days ? `${days}d ` : ''}${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
};

const getCountdownParts = (seconds: number) => ({
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60
});

const resolveImageUrl = (url: string, imageLibraryUrl: string, assetUrl: string) => url
    .replaceAll('${image.library.url}', imageLibraryUrl)
    .replaceAll('${asset.url}', assetUrl)
    .replaceAll('${images.url}', GetConfigurationValue<string>('images.url', ''));

export const HotelView: FC = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const hotelViewRef = useRef<HTMLDivElement>(null);
    const sceneRef = useRef<HTMLDivElement>(null);
    const figuresRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    const [sceneScale, setSceneScale] = useState(1);
    const [stageOffset, setStageOffset] = useState({ x: 0, y: 0 });
    const [sceneWidth, setSceneWidth] = useState(SCENE_WIDTH);
    const [pixelRatio, setPixelRatio] = useState(1);
    const [landingData, setLandingData] = useState<HotelViewLandingData>({ canEdit: false, scene: EMPTY_SCENE, slots: [] });
    const [clockSync, setClockSync] = useState<HotelClockSync | null>(null);
    // Which background the editor is working on: the base one or a day/night window.
    const [scheduleTarget, setScheduleTarget] = useState<'base' | number>('base');
    const [editingSlot, setEditingSlot] = useState<IHotelViewLandingSlot | null>(null);
    const [countdownInput, setCountdownInput] = useState('');
    const [editingScene, setEditingScene] = useState<IHotelViewLandingScene | null>(null);
    const [scenePick, setScenePick] = useState<SceneImageField | null>(null);
    const [layoutImage, setLayoutImage] = useState<HotelViewSceneLayer>('right');
    const [hallOfFameRankTab, setHallOfFameRankTab] = useState(0);
    const [receptionFolder, setReceptionFolder] = useState<ReceptionImageFolder | null>(null);
    const [receptionUpload, setReceptionUpload] = useState<{ name: string; sent: number; total: number } | null>(null);
    const [receptionError, setReceptionError] = useState('');
    const receptionFileInput = useRef<HTMLInputElement>(null);
    const pickedTileRef = useRef<HTMLButtonElement>(null);
    const [editingGoal, setEditingGoal] = useState<IHotelViewLandingSlot | null>(null);
    const [goalEndsInput, setGoalEndsInput] = useState('');
    const [slotDrag, setSlotDrag] = useState<HotelViewSlotDrag | null>(null);
    const [dragPosition, setDragPosition] = useState<{ slotId: number; x: number; y: number } | null>(null);
    const dragPositionRef = useRef<{ slotId: number; x: number; y: number } | null>(null);
    const [sceneDrag, setSceneDrag] = useState<HotelViewSceneDrag | null>(null);
    const [sceneDragPosition, setSceneDragPosition] = useState<{ target: HotelViewSceneDragTarget; x: number; y: number } | null>(null);
    const sceneDragPositionRef = useRef<{ target: HotelViewSceneDragTarget; x: number; y: number } | null>(null);
    const [now, setNow] = useState(Date.now());
    const imageLibraryUrl = GetConfigurationValue<string>('image.library.url', '');
    const assetUrl = GetConfigurationValue<string>('asset.url', '');

    useMessageEvent<HotelViewLandingEvent>(HotelViewLandingEvent, (event) => {
        const parser = event.getParser();

        setLandingData({ canEdit: parser.canEdit, scene: parser.scene, slots: parser.slots });
        setClockSync({ seconds: parser.clock.seconds, timeZone: parser.clock.timeZone, receivedAt: performance.now() });
    });

    useEffect(() => {
        SendMessageComposer(new HotelViewLandingRequestComposer());
    }, []);

    useEffect(() => {
        const interval = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(interval);
    }, []);

    useEffect(() => {
        const container = containerRef.current;

        if (!container) return;

        const updateScale = () => {
            const { width, height } = container.getBoundingClientRect();

            if (!width || !height) return;

            // The scene always fills the screen height, so artwork anchored to its edges sits on
            // the screen edges and a narrow screen (a phone held upright) crops it instead of
            // shrinking it into a strip. The stage holds the widgets, so it must fit whole. The
            // sprites stay sharp by being rasterised for the exact device size instead
            // (sharpRaster.ts), not by rounding these scales.
            const devicePixelRatio = window.devicePixelRatio || 1;
            const nextSceneScale = height / HOTEL_VIEW_HEIGHT;
            const nextScale = Math.min(width / HOTEL_VIEW_WIDTH, nextSceneScale);

            setScale(nextScale);
            setSceneScale(nextSceneScale);
            setSceneWidth(width / nextSceneScale);
            setPixelRatio(devicePixelRatio);
            setStageOffset({ x: snapStageOffset(width - (HOTEL_VIEW_WIDTH * nextScale), devicePixelRatio), y: snapStageOffset(height - (HOTEL_VIEW_HEIGHT * nextScale), devicePixelRatio) });
        };

        const observer = new ResizeObserver(updateScale);

        observer.observe(container);
        updateScale();

        return () => observer.disconnect();
    }, []);

    // While the editor is open the stage follows the draft, so position, scale and
    // background are judged on the real screen before Save.
    const scene = editingScene ?? landingData.scene ?? EMPTY_SCENE;
    // A layout saved inside the centred canvas is read against this screen's centring.
    const readHallOfFameLayout = (json: string) => parseHallOfFameLayout(json, (sceneWidth - HOTEL_VIEW_WIDTH) / 2);
    const hallOfFameLayout = readHallOfFameLayout(scene.hallOfFameLayout);
    const withHallOfFameSlot = (source: IHotelViewLandingScene, rank: number, patch: Partial<HallOfFameSlotLayout>) => {
        const slots = readHallOfFameLayout(source.hallOfFameLayout);

        slots[rank] = { ...slots[rank], ...patch };

        return { ...source, hallOfFameLayout: serializeHallOfFameLayout(slots) };
    };
    const schedule = parseSceneSchedule(scene.backgroundSchedule);
    // `now` ticks every second, so the hotel minute is re-read on each render.
    const hotelMinutes = hotelMinutesOfDay(clockSync, performance.now());
    const liveScheduleIndex = activeScheduleIndex(schedule, hotelMinutes);
    const scheduledWindow = scheduleTarget === 'base' ? undefined : schedule[scheduleTarget];
    // Live: the window matching the hotel clock. Editing: the background being edited,
    // judged on the real screen before Save.
    const activeBackground = editingScene
        ? (scheduledWindow ? scheduledWindow.background : scene.backgroundUrl)
        : resolveScheduledBackground(scene.backgroundUrl, schedule, hotelMinutes);
    const backgroundImage = sceneBackgroundImage(activeBackground, (url) => resolveImageUrl(url, imageLibraryUrl, assetUrl));
    // The scene (edge artwork, own avatar) and the stage (widgets, Hall of Fame) are two
    // sibling canvases that read their scales from the container; the two differ only on a
    // screen narrower than the stage. The stage is centred; the scene spans the full
    // screen, so edge layers hang from the screen edges whatever the aspect ratio.
    const containerStyle = {
        '--hotel-view-background': backgroundImage,
        '--hotel-view-scale': scale,
        '--hotel-view-scene-scale': sceneScale,
        '--hotel-view-scaled-height': `${HOTEL_VIEW_HEIGHT * scale}px`,
        '--hotel-view-scaled-width': `${HOTEL_VIEW_WIDTH * scale}px`,
        '--hotel-view-offset-x': `${stageOffset.x}px`,
        '--hotel-view-offset-y': `${stageOffset.y}px`,
        '--hotel-view-scene-width': `${sceneWidth}px`,
        overflow: 'hidden'
    } as CSSProperties;

    const handleSlotClick = (link: string) => {
        if (!link) return;

        if (link.startsWith('http://') || link.startsWith('https://')) {
            window.open(link, '_blank', 'noopener,noreferrer');
            return;
        }

        CreateLinkEvent(link);
    };

    const getCatalogLink = (slot: IHotelViewLandingSlot) => {
        const page = parseSlotConfig(slot.configJson).catalogPage?.trim();

        return page ? `catalog/open/${page}` : slot.link;
    };

    const getSelectedAction = (link: string) => HOTEL_VIEW_ACTIONS.some((action) => action.value === link) ? link : CUSTOM_ACTION;

    const selectSlotWidgetType = (type: IHotelViewLandingSlot['type']) => {
        const preset = SLOT_WIDGET_TYPES.find((widget) => widget.value === type);

        if (!preset || !editingSlot) return;

        setEditingSlot({ ...editingSlot, type, title: BrandText(preset.title), body: BrandText(preset.body), buttonText: preset.buttonText, link: preset.link, progress: type === 'bonus' ? editingSlot.progress : 0, progressLabel: type === 'bonus' ? editingSlot.progressLabel : '', configJson: serializeSlotConfig(getDefaultConfig(type)) });
    };

    const updateEditingConfig = (callback: (config: HotelViewSlotConfig) => HotelViewSlotConfig) => {
        if (!editingSlot) return;

        setEditingSlot({ ...editingSlot, configJson: serializeSlotConfig(callback(parseSlotConfig(editingSlot.configJson))) });
    };

    const openGoalEditor = (slot: IHotelViewLandingSlot) => {
        setEditingSlot(null);
        setCountdownInput('');
        setEditingGoal(slot);
        setGoalEndsInput(toEditableCountdownValue(parseSlotConfig(slot.configJson).goal?.endsAt));
    };

    const closeGoalEditor = () => {
        setEditingGoal(null);
        setGoalEndsInput('');
    };

    const updateEditingGoalConfig = (callback: (config: HotelViewSlotConfig) => HotelViewSlotConfig) => {
        if (!editingGoal) return;

        setEditingGoal({ ...editingGoal, configJson: serializeSlotConfig(callback(parseSlotConfig(editingGoal.configJson))) });
    };

    const updateGoal = (patch: Partial<HotelViewGoalConfig>) => updateEditingGoalConfig((config) => ({ ...config, goal: { ...(config.goal || DEFAULT_GOAL), ...patch } }));

    const updateGoalReward = (patch: Partial<HotelViewGoalReward>) => updateEditingGoalConfig((config) => {
        const reward = { ...(config.goal?.reward || {}), ...patch };
        const hasReward = Object.values(reward).some((value) => value !== undefined && value !== '');

        return { ...config, goal: { ...(config.goal || DEFAULT_GOAL), reward: hasReward ? reward : undefined } };
    });

    const updateVoteOption = (index: 0 | 1, patch: Partial<HotelViewVoteOption>) => updateEditingGoalConfig((config) => {
        const options = [config.voteOptions?.[0] || defaultVoteOptions()[0], config.voteOptions?.[1] || defaultVoteOptions()[1]];

        options[index] = { ...options[index], ...patch };

        return { ...config, voteOptions: options };
    });

    const saveGoal = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!editingGoal) return;

        const endsAt = goalEndsInput ? parseEditableCountdownValue(goalEndsInput) : null;

        if (goalEndsInput && !endsAt) return;

        const config = parseSlotConfig(editingGoal.configJson);
        const goal = { ...(config.goal || DEFAULT_GOAL), target: Math.max(1, Math.floor(config.goal?.target || DEFAULT_GOAL.target)), endsAt: endsAt ? new Date(endsAt).toISOString() : undefined };

        SendMessageComposer(new HotelViewLandingSaveComposer({ ...editingGoal, configJson: serializeSlotConfig({ ...config, goal }) }));
        closeGoalEditor();
    };

    const resetCommunityGoalVotes = (slotId: number) => {
        const clearVote = (slot: IHotelViewLandingSlot) => slot.id === slotId
            ? { ...slot, configJson: withoutUserVote(slot.configJson) }
            : slot;

        setLandingData((current) => ({ ...current, slots: current.slots.map(clearVote) }));
        setEditingSlot((current) => current?.id === slotId ? clearVote(current) : current);
        setEditingGoal((current) => current?.id === slotId ? clearVote(current) : current);
        SendMessageComposer(new HotelViewLandingResetVotesComposer(slotId));
        SendMessageComposer(new HotelViewLandingRequestComposer());
    };

    const saveSlot = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!editingSlot) return;

        const isCountdown = editingSlot.type === 'nextlimitedrarecountdown' || editingSlot.type === 'expiringcatalogpage' || editingSlot.type === 'expiringcatalogpagesmall';
        const endsAt = isCountdown && countdownInput ? parseEditableCountdownValue(countdownInput) : null;

        if (isCountdown && countdownInput && !endsAt) return;

        const slotToSave = endsAt
            ? {
                ...editingSlot,
                configJson: serializeSlotConfig({
                    ...parseSlotConfig(editingSlot.configJson),
                    endsAt,
                    ...(editingSlot.type === 'nextlimitedrarecountdown' ? { useServerLTD: false } : {})
                })
            }
            : editingSlot;

        SendMessageComposer(new HotelViewLandingSaveComposer(slotToSave));
        setEditingSlot(null);
        setCountdownInput('');
    };

    const imagesUrl = GetConfigurationValue<string>('images.url', '');

    useEffect(() => {
        if (!editingScene) setScenePick(null);
    }, [editingScene]);

    const galleryOpen = !!editingScene && !!scenePick;

    // Asked again at every opening: images reach the folder from this gallery and from outside it.
    useEffect(() => {
        if (!galleryOpen) return;

        let cancelled = false;

        setReceptionError('');
        loadReceptionImages(imagesUrl, requestReceptionFolder).then((folder) => {
            // A request the emulator dropped (rate limit) must not swap the real folder for the stock list.
            if (!cancelled) setReceptionFolder((current) => (current?.source === 'folder' && folder.source === 'fallback' ? current : folder));
        });

        return () => { cancelled = true; };
    }, [galleryOpen, imagesUrl]);

    useEffect(() => {
        if (galleryOpen) pickedTileRef.current?.scrollIntoView({ block: 'center' });
    }, [galleryOpen, scenePick, receptionFolder]);

    const editingSchedule = editingScene ? parseSceneSchedule(editingScene.backgroundSchedule) : [];
    const editingWindow = scheduleTarget === 'base' ? undefined : editingSchedule[scheduleTarget];
    const targetBackground = editingScene ? (editingWindow ? editingWindow.background : editingScene.backgroundUrl) : '';
    const sceneBackground = editingScene ? parseSceneBackground(targetBackground) : null;

    const setEditingSchedule = (windows: SceneScheduleWindow[]) => {
        if (editingScene) setEditingScene({ ...editingScene, backgroundSchedule: serializeSceneSchedule(windows) });
    };

    // Applied to the latest draft, not to the one of this render: an upload ends seconds after it started.
    const withTargetBackground = (source: IHotelViewLandingScene, value: string): IHotelViewLandingScene => {
        const windows = parseSceneSchedule(source.backgroundSchedule);

        return scheduleTarget !== 'base' && windows[scheduleTarget]
            ? { ...source, backgroundSchedule: serializeSceneSchedule(windows.map((window, index) => (index === scheduleTarget ? { ...window, background: value } : window))) }
            : { ...source, backgroundUrl: value };
    };

    const withSceneImage = (source: IHotelViewLandingScene, field: SceneImageField, value: string): IHotelViewLandingScene =>
        (field === 'backgroundUrl' ? withTargetBackground(source, value) : { ...source, [field]: value });

    const setTargetBackground = (value: string) => setEditingScene((current) => current && withTargetBackground(current, value));

    const setSceneBackground = (background: SceneBackground) => {
        if (!editingScene) return;

        if (background.kind !== 'image') setScenePick((current) => (current === 'backgroundUrl' ? null : current));

        setTargetBackground(serializeSceneBackground(background));
    };

    const addScheduleWindow = () => {
        if (!editingScene) return;

        setEditingSchedule([...editingSchedule, nextScheduleWindow(editingSchedule, editingScene.backgroundUrl)]);
        setScheduleTarget(editingSchedule.length);
    };

    const removeScheduleWindow = (index: number) => {
        setEditingSchedule(editingSchedule.filter((_, position) => position !== index));
        setScheduleTarget('base');
    };

    const setScheduleBound = (index: number, bound: 'from' | 'to', value: string) => {
        if (value) setEditingSchedule(editingSchedule.map((window, position) => (position === index ? { ...window, [bound]: value } : window)));
    };

    const switchSceneBackground = (kind: SceneBackgroundKind) => {
        if (sceneBackground) setSceneBackground(defaultSceneBackground(kind, sceneBackground));
    };

    const pickSceneImage = (name: string | null) => {
        const field = scenePick;

        if (field) setEditingScene((current) => current && withSceneImage(current, field, name ? receptionImageTemplate(name) : ''));
    };

    const pickedSceneImage = scenePick ? (scenePick === 'backgroundUrl' ? targetBackground : editingScene?.[scenePick] ?? '') : '';
    const pickedSceneImageLabel = pickedSceneImage ? receptionImageName(pickedSceneImage) ?? pickedSceneImage : 'None';

    const uploadReceptionFile = async (file: File | undefined) => {
        const field = scenePick;

        if (!file || !field || !receptionFolder?.uploadEnabled || receptionUpload) return;

        const fileName = receptionImageFileName(file.name);

        if (!fileName) {
            setReceptionError('Pick a .png, .gif, .webp or .jpg image.');
            return;
        }

        if (file.size > receptionFolder.maxBytes) {
            setReceptionError(`The image exceeds ${Math.floor(receptionFolder.maxBytes / (1024 * 1024))} MB.`);
            return;
        }

        const name = freeReceptionImageName(fileName, receptionFolder.names);

        setReceptionError('');
        setReceptionUpload({ name, sent: 0, total: file.size });

        try {
            await uploadReceptionImage(name, new Uint8Array(await file.arrayBuffer()), (sent) => setReceptionUpload({ name, sent, total: file.size }));
            setReceptionFolder((current) => current && { ...current, names: withReceptionImage(current.names, name) });
            setEditingScene((current) => current && withSceneImage(current, field, receptionImageTemplate(name)));
        } catch (error) {
            setReceptionError((error as CodedError).code ? (error as CodedError).message : 'The upload failed. Try again.');
        } finally {
            setReceptionUpload(null);
        }
    };

    const saveScene = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!editingScene) return;

        SendMessageComposer(new HotelViewLandingSaveSceneComposer(editingScene));
        setEditingScene(null);
    };

    const getSlotPositionStyle = (slot: IHotelViewLandingSlot) => {
        const config = parseSlotConfig(slot.configJson);
        const position = dragPosition?.slotId === slot.id
            ? dragPosition
            : (Number.isFinite(config.positionX) && Number.isFinite(config.positionY) ? { x: config.positionX as number, y: config.positionY as number } : null);

        return position ? { left: `${position.x}px`, top: `${position.y}px` } : undefined;
    };

    const startSlotDrag = (event: PointerEvent<HTMLButtonElement>, slot: IHotelViewLandingSlot) => {
        if (!landingData.canEdit || !hotelViewRef.current) return;

        const slotElement = event.currentTarget.closest<HTMLElement>('.hotelview-slot');
        const hotelRect = hotelViewRef.current.getBoundingClientRect();
        const slotRect = slotElement?.getBoundingClientRect();

        if (!slotRect || !hotelRect) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragPositionRef.current = null;
        setSlotDrag({
            slotId: slot.id,
            pointerId: event.pointerId,
            offsetX: (event.clientX - slotRect.left) / scale,
            offsetY: (event.clientY - slotRect.top) / scale,
            width: slotRect.width / scale,
            height: slotRect.height / scale
        });
    };

    const moveSlotDrag = (event: PointerEvent<HTMLButtonElement>) => {
        if (!slotDrag || slotDrag.pointerId !== event.pointerId || !hotelViewRef.current) return;

        const hotelRect = hotelViewRef.current.getBoundingClientRect();
        const x = Math.round(Math.max(0, Math.min(HOTEL_VIEW_WIDTH - slotDrag.width, ((event.clientX - hotelRect.left) / scale) - slotDrag.offsetX)));
        const y = Math.round(Math.max(0, Math.min(HOTEL_VIEW_HEIGHT - slotDrag.height, ((event.clientY - hotelRect.top) / scale) - slotDrag.offsetY)));

        const position = { slotId: slotDrag.slotId, x, y };

        dragPositionRef.current = position;
        setDragPosition(position);
    };

    const finishSlotDrag = (event: PointerEvent<HTMLButtonElement>) => {
        if (!slotDrag || slotDrag.pointerId !== event.pointerId) return;

        const position = dragPositionRef.current?.slotId === slotDrag.slotId ? dragPositionRef.current : null;
        const slot = landingData.slots.find((value) => value.id === slotDrag.slotId);

        if (position && slot) {
            const updatedSlot = {
                ...slot,
                configJson: serializeSlotConfig({ ...parseSlotConfig(slot.configJson), positionX: position.x, positionY: position.y })
            };

            setLandingData((current) => ({ ...current, slots: current.slots.map((value) => value.id === updatedSlot.id ? updatedSlot : value) }));
            SendMessageComposer(new HotelViewLandingSaveComposer(updatedSlot));
        }

        setSlotDrag(null);
        dragPositionRef.current = null;
        setDragPosition(null);
    };

    const getSceneCoordinates = (target: HotelViewSceneDragTarget) => {
        if (sceneDragPosition?.target === target) return sceneDragPosition;

        const rank = hallOfFameRank(target);

        if (rank >= 0) return hallOfFameLayout[rank];

        const x = scene[`${target}X` as keyof IHotelViewLandingScene] as number;
        const y = scene[`${target}Y` as keyof IHotelViewLandingScene] as number;

        return { x, y };
    };

    const getScenePositionStyle = (target: HotelViewSceneDragTarget) => {
        const position = getSceneCoordinates(target);

        if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return undefined;

        // A placed rank only moves its slot: its scale lives in the figure zoom.
        if (hallOfFameRank(target) >= 0) {
            return position.x < 0 || position.y < 0 ? undefined : ({ left: `${position.x}px`, top: `${position.y}px` } as CSSProperties);
        }

        return isScenePositionPlaced(position) ? scenePositionStyle(target as HotelViewSceneLayer, position) : undefined;
    };

    // The editor scale sizes the layer box itself, so the drag keeps measuring the real size;
    // the scene scale comes from the parent canvas. The layer is rasterised for the product.
    const sceneLayerScale = (image: HotelViewSceneLayer) => {
        const percent = scene[`${image}Scale`];

        return percent > 0 ? percent / 100 : 1;
    };
    const sceneDeviceScale = (image: HotelViewSceneLayer) => sceneLayerScale(image) * sceneScale * pixelRatio;
    // Avatars are sized in device pixels, not with their canvas: a fractional scale made
    // the sprite pixels uneven even at 100%. Their CSS scale is derived back from that.
    const spriteBase = spriteBaseFactor(scale * pixelRatio);
    const sceneSpriteBase = spriteBaseFactor(sceneScale * pixelRatio);
    const avatarDeviceScale = sceneSpriteBase * sceneLayerScale('avatar');
    const avatarScale = avatarDeviceScale / (sceneScale * pixelRatio);
    const sceneImage = (image: 'left' | 'right' | 'drape', url: string) => <HotelViewSceneImage src={resolveImageUrl(url, imageLibraryUrl, assetUrl)} scale={sceneLayerScale(image)} deviceScale={sceneDeviceScale(image)} />;
    // Counter-scaled to the avatars' device size, then the rank scale on top. A rank placed
    // on the artwork stands on a canvas at the scene's scale, the strip on the stage.
    // A zoom, not a transform: a scaled layer is composited with bilinear filtering.
    const hallOfFameDeviceScale = (rankScale: number, placed: boolean) => (placed ? sceneSpriteBase : spriteBase) * (rankScale / 100);
    const hallOfFameZoom = (rankScale: number, placed: boolean) => hallOfFameDeviceScale(rankScale, placed) / ((placed ? sceneScale : scale) * pixelRatio);
    // The plugin sends the ranks of the last save: a size lowered in the editor is previewed by cutting them here.
    const hallOfFameUsers = scene.hallOfFameUsers.slice(0, clampHallOfFameCount(scene.hallOfFameCount));
    const hallOfFameShown = scene.hallOfFameEnabled && hallOfFameUsers.length > 0;
    const renderHallOfFameUser = (user: IHotelViewLandingScene['hallOfFameUsers'][number], index: number, placed: boolean) => {
        const slot = hallOfFameLayout[index];
        const style = placed ? getScenePositionStyle(`hof:${index}`) : undefined;

        return (
            <div key={user.id} className={`hotelview-hall-of-fame-user${placed ? ' hotelview-hall-of-fame-user--placed' : ''}`} style={style} title={user.username}>
                <div className="hotelview-hall-of-fame-figure" style={{ zoom: hallOfFameZoom(slot.scale, placed) }}>
                    <HotelViewAvatar className="hotelview-hall-of-fame-avatar" figure={user.figure} gender={user.gender} direction={slot.direction} animation={slot.animation} deviceScale={hallOfFameDeviceScale(slot.scale, placed)} />
                    <span>{user.username}</span>
                    {landingData.canEdit && <button type="button" className="hotelview-scene-drag-handle hotelview-hall-of-fame-user-drag-handle" onPointerDown={(event) => startSceneDrag(event, `hof:${index}`)} title={`Drag ${user.username}`} aria-label={`Move ${user.username}`}>↕</button>}
                </div>
            </div>
        );
    };
    const isHallOfFamePlaced = (index: number) => {
        const position = getSceneCoordinates(`hof:${index}`);

        return position.x >= 0 && position.y >= 0;
    };
    const sceneDragRoot = (target: HotelViewSceneDragTarget) => (hallOfFameRank(target) >= 0 ? figuresRef : sceneRef).current;

    const sceneDragHandle = (image: HotelViewSceneLayer, title: string) => landingData.canEdit && <button type="button" className="hotelview-scene-drag-handle" onPointerDown={(event) => startSceneDrag(event, image)} onPointerMove={moveSceneDrag} onPointerUp={finishSceneDrag} onPointerCancel={finishSceneDrag} title={title}>↕</button>;

    const startSceneDrag = (event: PointerEvent<HTMLButtonElement>, target: HotelViewSceneDragTarget) => {
        const isHallOfFame = hallOfFameRank(target) >= 0;
        const element = event.currentTarget.closest<HTMLElement>(isHallOfFame ? '.hotelview-hall-of-fame-figure' : '.hotelview-edge');
        const rootRect = sceneDragRoot(target)?.getBoundingClientRect();
        const elementRect = element?.getBoundingClientRect();

        if (!landingData.canEdit || !rootRect || !elementRect) return;

        event.preventDefault();
        // A rank leaves the strip for the stage layer on its first move, which remounts its
        // handle and drops any capture: those drags are followed from the window instead.
        if (!isHallOfFame) event.currentTarget.setPointerCapture(event.pointerId);
        sceneDragPositionRef.current = null;
        setSceneDrag({
            target,
            pointerId: event.pointerId,
            offsetX: (event.clientX - elementRect.left) / sceneScale,
            offsetY: (event.clientY - elementRect.top) / sceneScale,
            width: elementRect.width / sceneScale,
            height: elementRect.height / sceneScale
        });
    };

    const moveSceneDrag = (event: Pick<PointerEvent<HTMLButtonElement>, 'clientX' | 'clientY' | 'pointerId'>) => {
        if (!sceneDrag || sceneDrag.pointerId !== event.pointerId) return;

        const rootRect = sceneDragRoot(sceneDrag.target)?.getBoundingClientRect();

        if (!rootRect) return;

        // Pointer deltas become scene pixels: both canvases start at the left screen edge.
        const pointerX = ((event.clientX - rootRect.left) / sceneScale) - sceneDrag.offsetX;
        const pointerY = ((event.clientY - rootRect.top) / sceneScale) - sceneDrag.offsetY;
        // A rank stays on the screen it is placed from: off it, it would count as in the strip.
        const { x, y } = hallOfFameRank(sceneDrag.target) >= 0
            ? { x: Math.round(Math.max(0, Math.min(sceneWidth - sceneDrag.width, pointerX))), y: Math.round(Math.max(0, Math.min(HOTEL_VIEW_HEIGHT - sceneDrag.height, pointerY))) }
            : scenePositionFromBox(sceneDrag.target as HotelViewSceneLayer, { left: pointerX, top: pointerY, width: sceneDrag.width, height: sceneDrag.height }, sceneWidth);
        const position = { target: sceneDrag.target, x, y };

        sceneDragPositionRef.current = position;
        setSceneDragPosition(position);
    };

    const finishSceneDrag = (event: Pick<PointerEvent<HTMLButtonElement>, 'pointerId'>) => {
        if (!sceneDrag || sceneDrag.pointerId !== event.pointerId) return;

        const position = sceneDragPositionRef.current?.target === sceneDrag.target ? sceneDragPositionRef.current : null;

        if (position) {
            const rank = hallOfFameRank(position.target);
            const updatedScene = rank >= 0
                ? withHallOfFameSlot(scene, rank, { x: position.x, y: position.y })
                : ({ ...scene, [`${position.target}X`]: position.x, [`${position.target}Y`]: position.y } as IHotelViewLandingScene);

            if (editingScene) {
                setEditingScene(updatedScene);
            } else {
                setLandingData((current) => ({ ...current, scene: updatedScene }));
                SendMessageComposer(new HotelViewLandingSaveSceneComposer(updatedScene));
            }
        }

        setSceneDrag(null);
        sceneDragPositionRef.current = null;
        setSceneDragPosition(null);
    };

    const moveSceneDragRef = useRef(moveSceneDrag);
    const finishSceneDragRef = useRef(finishSceneDrag);

    moveSceneDragRef.current = moveSceneDrag;
    finishSceneDragRef.current = finishSceneDrag;

    useEffect(() => {
        if (!sceneDrag || hallOfFameRank(sceneDrag.target) < 0) return;

        const move = (event: globalThis.PointerEvent) => moveSceneDragRef.current(event);
        const finish = (event: globalThis.PointerEvent) => finishSceneDragRef.current(event);

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', finish);
        window.addEventListener('pointercancel', finish);

        return () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', finish);
            window.removeEventListener('pointercancel', finish);
        };
    }, [sceneDrag]);

    return (
        <div ref={containerRef} className="nitro-hotel-view block fixed w-full h-full" style={containerStyle}>
            <div className="hotelview-scene"><div ref={sceneRef} className="hotelview-scene-canvas">
            {scene.leftUrl && <div className="hotelview-edge hotelview-edge-left" style={getScenePositionStyle('left')}>{sceneImage('left', scene.leftUrl)}</div>}
            <div className="hotelview-edge hotelview-edge-avatar" style={getScenePositionStyle('avatar')}><HotelViewAvatar figure={GetSessionDataManager().figure} gender={GetSessionDataManager().gender} direction={scene.avatarDirection} animation={scene.avatarAnimation} scale={avatarScale} deviceScale={avatarDeviceScale} />{sceneDragHandle('avatar', 'Drag your avatar')}</div>
            {scene.rightUrl && <div className="hotelview-edge hotelview-edge-right" style={getScenePositionStyle('right')}>{sceneImage('right', scene.rightUrl)}</div>}
            {scene.drapeUrl && <div className="hotelview-edge hotelview-edge-drape" style={getScenePositionStyle('drape')}>{sceneImage('drape', scene.drapeUrl)}</div>}
            </div></div>
            <div className="hotelview-stage">
                <div ref={hotelViewRef} className="hotelview">
                    <div className="hotelview-background" />
                    {landingData.canEdit && <button type="button" className="hotelview-scene-edit hotelview-scene-edit-background" onClick={() => { setScheduleTarget(liveScheduleIndex >= 0 ? liveScheduleIndex : 'base'); setEditingScene(scene); }} aria-label="Edit HotelView background" title="Edit HotelView background">BG</button>}
                    <main className="hotelview-slots">
                        {landingData.slots.filter((slot) => slot.enabled || landingData.canEdit).map((slot) => (
                            <section key={slot.id} className={`hotelview-slot hotelview-slot-${slot.id} hotelview-slot-${slot.type}${slot.enabled ? '' : ' hotelview-slot-disabled'}`} style={getSlotPositionStyle(slot)}>
                                {slot.enabled && <>
                                    {slot.imageUrl && <img className="hotelview-slot-image" src={resolveImageUrl(slot.imageUrl, imageLibraryUrl, assetUrl)} alt="" />}
                                    {!slot.imageUrl && slot.type === 'nextlimitedrarecountdown' && <img className="hotelview-slot-image hotelview-ltd-countdown-icon" src={LTD_COUNTDOWN_ICON} alt="" />}
                                    <div className="hotelview-slot-copy">
                                        {(() => {
                                            const config = parseSlotConfig(slot.configJson);
                                            const isCountdown = slot.type === 'nextlimitedrarecountdown' || slot.type === 'expiringcatalogpage' || slot.type === 'expiringcatalogpagesmall';
                                            const seconds = isCountdown ? getSecondsRemaining(config.endsAt, now) : null;
                                            const isLtdPending = slot.type === 'nextlimitedrarecountdown' && seconds !== null && seconds > 0;
                                            const isExpired = (slot.type === 'expiringcatalogpage' || slot.type === 'expiringcatalogpagesmall') && seconds === 0;
                                            const voteOptions = config.voteOptions || [];
                                            const voteTotal = voteOptions.reduce((total, option) => total + (config.voteCounts?.[String(option.id)] || 0), 0);
                                            const countdown = seconds === null ? null : getCountdownParts(seconds);
                                            const goal = slot.type === 'communitygoal' ? config.goal : undefined;
                                            const goalProgress = Math.max(0, config.goalProgress || 0);
                                            const goalTarget = Math.max(1, goal?.target || 1);
                                            const goalSeconds = goal ? getSecondsRemaining(goal.endsAt, now) : null;
                                            const goalReached = !!goal && goalProgress >= goalTarget;
                                            const goalUnit = GOAL_METRICS.find((metric) => metric.value === goal?.metric)?.unit || '';

                                            return <>
                                        {slot.title && <h2>{slot.title}</h2>}
                                        {slot.body && <p>{slot.body}</p>}
                                        {slot.type === 'bonus' && <div className="hotelview-progress"><span style={{ width: `${Math.min(100, Math.max(0, slot.progress))}%` }} /></div>}
                                        {goal && <div className={`hotelview-progress hotelview-goal-progress${goalReached ? ' hotelview-goal-reached' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={goalTarget} aria-valuenow={Math.min(goalTarget, goalProgress)}><span style={{ width: `${Math.min(100, (goalProgress / goalTarget) * 100)}%` }} /><em>{goalProgress.toLocaleString()} / {goalTarget.toLocaleString()} {goalUnit}</em></div>}
                                        {goal && <strong className="hotelview-goal-status">{goalReached ? 'Goal reached!' : (goalSeconds === null ? `${Math.max(0, goalTarget - goalProgress).toLocaleString()} ${goalUnit} to go` : (goalSeconds ? `Ends in ${formatCountdown(goalSeconds)}` : 'Goal ended'))}</strong>}
                                        {slot.type === 'communitygoal' && voteOptions.length > 0 && <div className="hotelview-progress hotelview-community-progress" aria-label={`${voteTotal} votes`}>{voteOptions.slice(0, 2).map((option, index) => <span key={option.id} className={`hotelview-community-progress-option-${index + 1}`} style={{ width: `${voteTotal ? ((config.voteCounts?.[String(option.id)] || 0) / voteTotal) * 100 : 0}%` }} />)}</div>}
                                        {seconds !== null && (slot.type === 'nextlimitedrarecountdown'
                                            ? <strong className="hotelview-countdown hotelview-ltd-countdown">{seconds ? <><span className="hotelview-ltd-countdown-values">{countdown?.days.toString().padStart(2, '0')}:{countdown?.hours.toString().padStart(2, '0')}:{countdown?.minutes.toString().padStart(2, '0')}:{countdown?.seconds.toString().padStart(2, '0')}</span><small>Days Hours Minutes Seconds</small></> : 'Available now'}</strong>
                                            : <strong className="hotelview-countdown">{isExpired ? 'Expired' : (seconds ? formatCountdown(seconds) : 'Available now')}</strong>)}
                                        {slot.progressLabel && <strong>{slot.progressLabel}</strong>}
                                        {slot.type === 'communitygoal' && voteOptions.length > 0
                                            ? <div className="hotelview-vote-options">{voteOptions.map((option) => <button key={option.id} className={config.userVote === option.id ? 'hotelview-vote-selected' : ''} type="button" disabled={config.userVote !== undefined} onClick={() => SendMessageComposer(new HotelViewLandingVoteComposer(slot.id, option.id))}>{option.label} <span>{config.voteCounts?.[String(option.id)] || 0}</span></button>)}</div>
                                            : <>{slot.buttonText && <button type="button" disabled={isLtdPending || isExpired} onClick={() => handleSlotClick(getCatalogLink(slot))}>{isLtdPending ? 'Coming soon' : slot.buttonText}</button>}{config.secondaryButtonText && <button type="button" onClick={() => handleSlotClick(config.secondaryLink || '')}>{config.secondaryButtonText}</button>}</>}
                                            </>;
                                        })()}
                                    </div>
                                </>}
                                {!slot.enabled && <span>Disabled slot</span>}
                                {landingData.canEdit && <button type="button" className="hotelview-slot-drag-handle" onPointerDown={(event) => startSlotDrag(event, slot)} onPointerMove={moveSlotDrag} onPointerUp={finishSlotDrag} onPointerCancel={finishSlotDrag} aria-label={`Move slot ${slot.id}`} title="Drag to move">↕</button>}
                                {landingData.canEdit && <button type="button" className="hotelview-slot-edit" onClick={() => { setEditingSlot(slot); setCountdownInput(toEditableCountdownValue(parseSlotConfig(slot.configJson).endsAt)); }} aria-label={`Edit slot ${slot.id}`}>✎</button>}
                                {landingData.canEdit && slot.type === 'communitygoal' && <button type="button" className="hotelview-goal-edit" onClick={() => openGoalEditor(slot)} aria-label={`Edit community goal of slot ${slot.id}`}>Edit goal</button>}
                            </section>
                        ))}
                    </main>
                    {hallOfFameShown && (
                        <div className="hotelview-hall-of-fame" aria-label="Hall of Fame">
                            {hallOfFameUsers.map((user, index) => (isHallOfFamePlaced(index) ? null : renderHallOfFameUser(user, index, false)))}
                        </div>
                    )}
                    {editingSlot && (
                        <NitroCardView className="hotel-view-editor ui-flat ui-flat--forms w-[560px] max-w-[95vw]" isResizable={false} theme="primary-slim" uniqueKey="hotel-view-slot-editor">
                        <NitroCardHeaderView headerText={`Edit slot ${editingSlot.id}`} onCloseClick={() => { setEditingSlot(null); setCountdownInput(''); }} />
                        <NitroCardContentView overflow="auto">
                        <form className="hotel-view-editor__form" onSubmit={saveSlot}>
                            <div className={`hotelview-editor-preview hotelview-editor-slot-preview${editingSlot.enabled ? '' : ' hotelview-slot-disabled'}`}>
                                <span className="hotelview-editor-preview-label">Preview</span>
                                {editingSlot.imageUrl && <img src={resolveImageUrl(editingSlot.imageUrl, imageLibraryUrl, assetUrl)} alt="" />}
                                <div>
                                    {editingSlot.title && <strong>{editingSlot.title}</strong>}
                                    {editingSlot.body && <p>{editingSlot.body}</p>}
                                    {editingSlot.type === 'communitygoal'
                                        ? <div className="hotelview-editor-preview-votes">{(parseSlotConfig(editingSlot.configJson).voteOptions || []).slice(0, 2).map((option) => <button key={option.id} type="button">{option.label || `Vote ${option.id}`}</button>)}</div>
                                        : editingSlot.buttonText && <button type="button">{editingSlot.buttonText}</button>}
                                </div>
                                {!editingSlot.enabled && <em>Disabled slot</em>}
                            </div>
                            <label className="hotelview-editor-toggle"><input type="checkbox" checked={editingSlot.enabled} onChange={(event) => setEditingSlot({ ...editingSlot, enabled: event.target.checked })} /><span>Enabled: {editingSlot.enabled ? 'Yes' : 'No'}</span></label>
                            <label>Widget type<select value={editingSlot.type} onChange={(event) => selectSlotWidgetType(event.target.value as IHotelViewLandingSlot['type'])}>{SLOT_WIDGET_TYPES.map((widget) => <option key={widget.value} value={widget.value}>{BrandText(widget.label)}</option>)}</select></label>
                            <label>Title<input value={editingSlot.title} onChange={(event) => setEditingSlot({ ...editingSlot, title: event.target.value })} /></label>
                            <label>Body<textarea value={editingSlot.body} onChange={(event) => setEditingSlot({ ...editingSlot, body: event.target.value })} /></label>
                            <label>Image URL<input value={editingSlot.imageUrl} onChange={(event) => setEditingSlot({ ...editingSlot, imageUrl: event.target.value })} /></label>
                            <label>Button<input value={editingSlot.buttonText} onChange={(event) => setEditingSlot({ ...editingSlot, buttonText: event.target.value })} /></label>
                            <label>Button action<select value={getSelectedAction(editingSlot.link)} onChange={(event) => setEditingSlot({ ...editingSlot, link: event.target.value === CUSTOM_ACTION ? '' : event.target.value })}><option value={CUSTOM_ACTION}>Custom link</option>{HOTEL_VIEW_ACTIONS.map((action) => <option key={action.value} value={action.value}>{action.label}</option>)}</select></label>
                            <label>Custom link<input value={editingSlot.link} placeholder="navigator/goto/123" onChange={(event) => setEditingSlot({ ...editingSlot, link: event.target.value })} /></label>
                            {['catalogpromo', 'catalogpromosmall', 'expiringcatalogpage', 'expiringcatalogpagesmall', 'nextlimitedrarecountdown'].includes(editingSlot.type) && <label>Catalog page name / ID<input value={parseSlotConfig(editingSlot.configJson).catalogPage || ''} placeholder="limited_rares" onChange={(event) => updateEditingConfig((config) => ({ ...config, catalogPage: event.target.value }))} /></label>}
                            {(editingSlot.type === 'expiringcatalogpage' || editingSlot.type === 'expiringcatalogpagesmall') && <label>Featured catalog slot<input type="number" min="1" value={parseSlotConfig(editingSlot.configJson).featuredSlot || ''} placeholder="Optional" onChange={(event) => updateEditingConfig((config) => ({ ...config, featuredSlot: Number(event.target.value) || undefined }))} /></label>}
                            {editingSlot.type !== 'communitygoal' && <><label>Progress<input type="number" min="0" max="100" value={editingSlot.progress} onChange={(event) => setEditingSlot({ ...editingSlot, progress: Number(event.target.value) })} /></label><label>Progress label<input value={editingSlot.progressLabel} onChange={(event) => setEditingSlot({ ...editingSlot, progressLabel: event.target.value })} /></label></>}
                            {editingSlot.type === 'nextlimitedrarecountdown' && <label className="hotelview-editor-toggle"><input type="checkbox" checked={parseSlotConfig(editingSlot.configJson).useServerLTD !== false} onChange={(event) => updateEditingConfig((config) => ({ ...config, useServerLTD: event.target.checked }))} /><span>Use emulator LTD configuration: {parseSlotConfig(editingSlot.configJson).useServerLTD !== false ? 'Yes' : 'No'}</span></label>}
                            {(editingSlot.type === 'nextlimitedrarecountdown' || editingSlot.type === 'expiringcatalogpage' || editingSlot.type === 'expiringcatalogpagesmall') && <label>Countdown ends<input className="hotelview-countdown-editor-input" value={countdownInput} placeholder="DD/MM/YYYY HH:mm" onChange={(event) => {
                                setCountdownInput(event.target.value);

                                if (editingSlot.type === 'nextlimitedrarecountdown' && event.target.value.trim()) updateEditingConfig((config) => ({ ...config, useServerLTD: false }));
                            }} /></label>}
                            {editingSlot.type === 'communitygoal' && <div className="ui-alert hotelview-goal-hint"><span>Goal metric, target, deadline, reward and the optional community vote live in their own window.</span><button type="button" className="ui-pill ui-pill--sm" onClick={() => openGoalEditor(editingSlot)}>Open goal settings</button></div>}
                            {editingSlot.type !== 'communitygoal' && <>
                                <label>Secondary button<input value={parseSlotConfig(editingSlot.configJson).secondaryButtonText || ''} onChange={(event) => updateEditingConfig((config) => ({ ...config, secondaryButtonText: event.target.value }))} /></label>
                                <label>Secondary action<select value={getSelectedAction(parseSlotConfig(editingSlot.configJson).secondaryLink || '')} onChange={(event) => updateEditingConfig((config) => ({ ...config, secondaryLink: event.target.value === CUSTOM_ACTION ? '' : event.target.value }))}><option value={CUSTOM_ACTION}>Custom link</option>{HOTEL_VIEW_ACTIONS.map((action) => <option key={action.value} value={action.value}>{action.label}</option>)}</select></label>
                                <label>Secondary custom link<input value={parseSlotConfig(editingSlot.configJson).secondaryLink || ''} onChange={(event) => updateEditingConfig((config) => ({ ...config, secondaryLink: event.target.value }))} /></label>
                            </>}
                            <footer className="ui-actions"><button type="button" className="ui-pill" onClick={() => { setEditingSlot(null); setCountdownInput(''); }}>Cancel</button><button type="submit" className="ui-pill ui-pill--accent">Save</button></footer>
                        </form>
                        </NitroCardContentView>
                        </NitroCardView>
                    )}
                    {editingScene && (
                        <NitroCardView className="hotel-view-editor ui-flat ui-flat--forms w-[560px] max-w-[95vw]" isResizable={false} theme="primary-slim" uniqueKey="hotel-view-scene-editor">
                        <NitroCardHeaderView headerText="Edit HotelView images" onCloseClick={() => setEditingScene(null)} />
                        <NitroCardContentView overflow="auto">
                        <form className="hotel-view-editor__form" onSubmit={saveScene}>
                            <div className="hotelview-editor-preview hotelview-editor-scene-preview">
                                <span className="hotelview-editor-preview-label">Background preview</span>
                                <div className="hotelview-editor-scene-canvas" style={{ backgroundImage: sceneBackgroundImage(targetBackground, (url) => resolveImageUrl(url, imageLibraryUrl, assetUrl)) }}>
                                    {editingScene.leftUrl && <img className="hotelview-editor-scene-left" src={resolveImageUrl(editingScene.leftUrl, imageLibraryUrl, assetUrl)} alt="" />}
                                    {editingScene.drapeUrl && <img className="hotelview-editor-scene-drape" src={resolveImageUrl(editingScene.drapeUrl, imageLibraryUrl, assetUrl)} alt="" />}
                                    {editingScene.rightUrl && <img className="hotelview-editor-scene-right" src={resolveImageUrl(editingScene.rightUrl, imageLibraryUrl, assetUrl)} alt="" />}
                                </div>
                            </div>
                            <fieldset className="hotelview-bg-editor hotelview-schedule-editor">
                                <legend>Day/night schedule <span className="hotelview-schedule-editor__clock">{hotelMinutes === null ? 'hotel clock unavailable' : `hotel time ${formatClockTime(hotelMinutes)} · ${clockSync?.timeZone || 'browser zone'}`}</span></legend>
                                <div className="hotelview-bg-editor__modes" role="tablist">
                                    <button type="button" role="tab" aria-selected={scheduleTarget === 'base'} className={`ui-pill ui-pill--sm${scheduleTarget === 'base' ? ' ui-pill--accent' : ''}`} onClick={() => setScheduleTarget('base')}>Default{liveScheduleIndex < 0 && editingSchedule.length > 0 && <span className="hotelview-schedule-editor__now">now</span>}</button>
                                    {editingSchedule.map((window, index) => (
                                        <span key={index} className="hotelview-schedule-editor__window">
                                            <button type="button" role="tab" aria-selected={scheduleTarget === index} className={`ui-pill ui-pill--sm${scheduleTarget === index ? ' ui-pill--accent' : ''}`} onClick={() => setScheduleTarget(index)}>{window.from}–{window.to}{liveScheduleIndex === index && <span className="hotelview-schedule-editor__now">now</span>}</button>
                                            <button type="button" className="hotelview-schedule-editor__remove" onClick={() => removeScheduleWindow(index)} aria-label={`Remove window ${window.from}–${window.to}`}>✕</button>
                                        </span>
                                    ))}
                                    <button type="button" className="ui-pill ui-pill--sm hotelview-bg-editor__clear" onClick={addScheduleWindow}>+ Add window</button>
                                </div>
                                {editingWindow && (
                                    <div className="hotelview-schedule-editor__bounds">
                                        <label>From <input type="time" value={editingWindow.from} onChange={(event) => setScheduleBound(scheduleTarget as number, 'from', event.target.value)} /></label>
                                        <label>To <input type="time" value={editingWindow.to} onChange={(event) => setScheduleBound(scheduleTarget as number, 'to', event.target.value)} /></label>
                                        <small>Hotel time; a window may cross midnight. Outside every window the default background shows.</small>
                                    </div>
                                )}
                            </fieldset>
                            {sceneBackground && (
                                <fieldset className="hotelview-bg-editor">
                                    <legend>{editingWindow ? `Background ${editingWindow.from}–${editingWindow.to}` : 'Background'}</legend>
                                    <div className="hotelview-bg-editor__modes" role="tablist">
                                        {([['image', 'Image'], ['solid', 'Colour'], ['gradient', 'Gradient']] as Array<[SceneBackgroundKind, string]>).map(([kind, label]) => (
                                            <button key={kind} type="button" role="tab" aria-selected={sceneBackground.kind === kind} className={`ui-pill ui-pill--sm${sceneBackground.kind === kind ? ' ui-pill--accent' : ''}`} onClick={() => switchSceneBackground(kind)}>{label}</button>
                                        ))}
                                        {sceneBackground.kind !== 'none' && <button type="button" className="ui-pill ui-pill--sm hotelview-bg-editor__clear" onClick={() => switchSceneBackground('none')}>Default</button>}
                                    </div>
                                    {(sceneBackground.kind === 'image' || sceneBackground.kind === 'none') && (
                                        <span className="hotelview-url-field">
                                            <input value={targetBackground} placeholder="Image URL, or pick a colour above" onChange={(event) => setTargetBackground(event.target.value)} />
                                            <button type="button" className={`ui-pill ui-pill--sm${scenePick === 'backgroundUrl' ? ' ui-pill--accent' : ''}`} aria-pressed={scenePick === 'backgroundUrl'} onClick={() => setScenePick(scenePick === 'backgroundUrl' ? null : 'backgroundUrl')}>Browse</button>
                                        </span>
                                    )}
                                    {sceneBackground.kind === 'solid' && (
                                        <div className="hotelview-bg-editor__row">
                                            <div className="hotelview-swatches">
                                                {SOLID_PRESETS.map((color) => <button key={color} type="button" className={`hotelview-swatch${sceneBackground.color === color ? ' is-selected' : ''}`} style={{ background: color }} title={color} aria-label={color} onClick={() => setSceneBackground({ kind: 'solid', color })} />)}
                                            </div>
                                            <label className="hotelview-color-input"><input type="color" value={sceneBackground.color} onChange={(event) => setSceneBackground({ kind: 'solid', color: event.target.value })} /><span>{sceneBackground.color}</span></label>
                                        </div>
                                    )}
                                    {sceneBackground.kind === 'gradient' && (
                                        <div className="hotelview-bg-editor__row">
                                            <div className="hotelview-swatches">
                                                {GRADIENT_PRESETS.map((preset) => { const value = serializeSceneBackground({ kind: 'gradient', ...preset }); return <button key={value} type="button" className={`hotelview-swatch${targetBackground === value ? ' is-selected' : ''}`} style={{ background: value }} title={value} aria-label={value} onClick={() => setSceneBackground({ kind: 'gradient', ...preset })} />; })}
                                            </div>
                                            <div className="hotelview-gradient-controls">
                                                <label className="hotelview-color-input"><input type="color" value={sceneBackground.from} onChange={(event) => setSceneBackground({ ...sceneBackground, from: event.target.value })} /><span>From</span></label>
                                                <label className="hotelview-color-input"><input type="color" value={sceneBackground.to} onChange={(event) => setSceneBackground({ ...sceneBackground, to: event.target.value })} /><span>To</span></label>
                                                <label className="hotelview-angle-input"><input type="range" min="0" max="359" value={sceneBackground.angle} onChange={(event) => setSceneBackground({ ...sceneBackground, angle: Number(event.target.value) })} /><span>{sceneBackground.angle}°</span></label>
                                            </div>
                                        </div>
                                    )}
                                </fieldset>
                            )}
                            {SCENE_IMAGE_FIELDS.filter(({ field }) => field !== 'backgroundUrl').map(({ field, label }) => (
                                <label key={field}>{label} URL
                                    <span className="hotelview-url-field">
                                        <input value={editingScene[field]} onChange={(event) => setEditingScene({ ...editingScene, [field]: event.target.value })} />
                                        <button type="button" className={`ui-pill ui-pill--sm${scenePick === field ? ' ui-pill--accent' : ''}`} aria-pressed={scenePick === field} onClick={() => setScenePick(scenePick === field ? null : field)}>Browse</button>
                                    </span>
                                </label>
                            ))}
                            {(() => {
                                const images: Array<{ image: HotelViewSceneLayer; label: string }> = [...SCENE_IMAGES.filter(({ image }) => editingScene[`${image}Url`]), { image: 'avatar', label: 'Your avatar' }];
                                const active = images.find((entry) => entry.image === layoutImage) ?? images[0];
                                const { image } = active;
                                const x = editingScene[`${image}X`];
                                const y = editingScene[`${image}Y`];
                                const scalePercent = editingScene[`${image}Scale`] > 0 ? editingScene[`${image}Scale`] : 100;
                                const placed = isScenePositionPlaced({ x, y });
                                const position = placed ? { x, y } : SCENE_LAYER_DEFAULTS[image];
                                const setPosition = (next: Partial<{ x: number; y: number }>) => setEditingScene({ ...editingScene, [`${image}X`]: next.x ?? position.x, [`${image}Y`]: next.y ?? position.y });

                                return (
                                    <fieldset className="hotelview-layout-editor">
                                        <legend>Size and position</legend>
                                        <div className="hotelview-layout-editor__images" role="tablist">
                                            {images.map((entry) => (
                                                <button key={entry.image} type="button" role="tab" aria-selected={entry.image === image} className={`ui-pill ui-pill--sm${entry.image === image ? ' ui-pill--accent' : ''}`} onClick={() => setLayoutImage(entry.image)}>{entry.label}</button>
                                            ))}
                                        </div>
                                        <label className="hotelview-angle-input"><span>Scale</span><input type="range" min={SCENE_SCALE_MIN} max={SCENE_SCALE_MAX} step="5" value={scalePercent} onChange={(event) => setEditingScene({ ...editingScene, [`${image}Scale`]: Number(event.target.value) })} /><span>{scalePercent}%</span></label>
                                        <label className="hotelview-angle-input"><span>Horizontal</span><input type="range" min={SCENE_POSITION_MIN_X} max={SCENE_POSITION_MAX_X} step="2" value={position.x} onChange={(event) => setPosition({ x: Number(event.target.value) })} /><span>{position.x}</span></label>
                                        <label className="hotelview-angle-input"><span>Vertical</span><input type="range" min={SCENE_POSITION_MIN_Y} max={SCENE_POSITION_MAX_Y} step="2" value={position.y} onChange={(event) => setPosition({ y: Number(event.target.value) })} /><span>{position.y}</span></label>
                                        {image === 'avatar' && (
                                            <div className="hotelview-layout-editor__avatar">
                                                <label>Facing<select value={editingScene.avatarDirection} onChange={(event) => setEditingScene({ ...editingScene, avatarDirection: Number(event.target.value) })}>{AVATAR_DIRECTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
                                                <label>Animation<select value={editingScene.avatarAnimation} onChange={(event) => setEditingScene({ ...editingScene, avatarAnimation: event.target.value })}>{AVATAR_ANIMATIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
                                            </div>
                                        )}
                                        <div className="hotelview-layout-editor__actions">
                                            <span>{placed ? 'Custom position · drag the ↕ handle on the hotel view to fine-tune' : 'Default position'}</span>
                                            <button type="button" className="ui-pill ui-pill--sm" disabled={!placed && scalePercent === 100 && (image !== 'avatar' || (editingScene.avatarDirection === 2 && !editingScene.avatarAnimation))} onClick={() => setEditingScene({ ...editingScene, [`${image}X`]: -1, [`${image}Y`]: -1, [`${image}Scale`]: 100, ...(image === 'avatar' ? { avatarDirection: 2, avatarAnimation: '' } : {}) })}>Reset</button>
                                        </div>
                                    </fieldset>
                                );
                            })()}
                            <label className="hotelview-editor-toggle"><input type="checkbox" checked={editingScene.hallOfFameEnabled} onChange={(event) => setEditingScene({ ...editingScene, hallOfFameEnabled: event.target.checked })} /><span>Hall of Fame: {editingScene.hallOfFameEnabled ? 'Enabled' : 'Disabled'}</span></label>
                            {editingScene.hallOfFameEnabled && <>
                                <label>Hall of Fame ranking<select value={editingScene.hallOfFameMode} onChange={(event) => setEditingScene({ ...editingScene, hallOfFameMode: event.target.value })}><option value="latest_registered">Latest registered users</option><option value="online_time">Most online time</option><option value="achievement_score">Highest achievement score</option><option value="currency">Highest currency balance</option></select></label>
                                {editingScene.hallOfFameMode === 'currency' && <label>Currency type<input type="number" min="0" value={editingScene.hallOfFameCurrencyType} onChange={(event) => setEditingScene({ ...editingScene, hallOfFameCurrencyType: Math.max(0, Number(event.target.value) || 0) })} /></label>}
                                {(() => {
                                    const count = clampHallOfFameCount(editingScene.hallOfFameCount);
                                    const slots = readHallOfFameLayout(editingScene.hallOfFameLayout);
                                    const rank = Math.min(hallOfFameRankTab, count - 1);
                                    const slot = slots[rank];
                                    const fallback = defaultHallOfFameSlot(rank);
                                    const placed = slot.x >= 0 && slot.y >= 0;
                                    // A rank still in the strip starts from roughly where the strip draws it.
                                    const position = placed ? slot : { x: Math.round(sceneWidth / 2 - 32 + (rank - (count - 1) / 2) * 64), y: HOTEL_VIEW_HEIGHT - 166 };
                                    const isDefault = !placed && slot.scale === 100 && slot.direction === fallback.direction && !slot.animation;
                                    const update = (patch: Partial<HallOfFameSlotLayout>) => setEditingScene(withHallOfFameSlot(editingScene, rank, patch));
                                    const setPosition = (next: Partial<{ x: number; y: number }>) => update({ x: next.x ?? position.x, y: next.y ?? position.y });

                                    return (
                                        <fieldset className="hotelview-layout-editor hotelview-layout-editor--ranks">
                                            <legend>Hall of Fame avatars</legend>
                                            <label className="hotelview-angle-input"><span>Shown</span><input type="range" min="1" max={HALL_OF_FAME_SLOTS} step="1" value={count} onChange={(event) => setEditingScene({ ...editingScene, hallOfFameCount: Number(event.target.value) })} /><span>{count}</span></label>
                                            <div className="hotelview-layout-editor__images" role="tablist">
                                                {slots.slice(0, count).map((_, index) => <button key={index} type="button" role="tab" aria-selected={index === rank} className={`ui-pill ui-pill--sm${index === rank ? ' ui-pill--accent' : ''}`} title={landingData.scene.hallOfFameUsers[index]?.username} onClick={() => setHallOfFameRankTab(index)}>#{index + 1}</button>)}
                                            </div>
                                            <label className="hotelview-angle-input"><span>Scale</span><input type="range" min={SCENE_SCALE_MIN} max={SCENE_SCALE_MAX} step="5" value={slot.scale} onChange={(event) => update({ scale: Number(event.target.value) })} /><span>{slot.scale}%</span></label>
                                            <label className="hotelview-angle-input"><span>Horizontal</span><input type="range" min="0" max={Math.max(HOTEL_VIEW_WIDTH, Math.round(sceneWidth))} step="2" value={position.x} onChange={(event) => setPosition({ x: Number(event.target.value) })} /><span>{position.x}</span></label>
                                            <label className="hotelview-angle-input"><span>Vertical</span><input type="range" min="0" max={HOTEL_VIEW_HEIGHT} step="2" value={position.y} onChange={(event) => setPosition({ y: Number(event.target.value) })} /><span>{position.y}</span></label>
                                            <div className="hotelview-layout-editor__avatar">
                                                <label>Facing<select value={slot.direction} onChange={(event) => update({ direction: Number(event.target.value) })}>{AVATAR_DIRECTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
                                                <label>Animation<select value={slot.animation} onChange={(event) => update({ animation: event.target.value })}>{AVATAR_ANIMATIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
                                            </div>
                                            <div className="hotelview-layout-editor__actions">
                                                <span>{landingData.scene.hallOfFameUsers[rank] ? `${landingData.scene.hallOfFameUsers[rank].username} · ` : ''}{placed ? 'Placed on the artwork · drag the ↕ handle to fine-tune' : 'In the strip'}</span>
                                                <button type="button" className="ui-pill ui-pill--sm" disabled={isDefault} onClick={() => update(fallback)}>Reset</button>
                                            </div>
                                        </fieldset>
                                    );
                                })()}
                            </>}
                            <footer className="ui-actions"><button type="button" className="ui-pill" onClick={() => setEditingScene(null)}>Cancel</button><button type="submit" className="ui-pill ui-pill--accent">Save</button></footer>
                        </form>
                        </NitroCardContentView>
                        </NitroCardView>
                    )}
                    {editingScene && scenePick && (
                        <NitroCardView className="hotel-view-asset-picker ui-flat w-[520px] max-w-[95vw]" isResizable={false} theme="primary-slim" uniqueKey="hotel-view-asset-picker">
                        <NitroCardHeaderView headerText={`${SCENE_IMAGE_FIELDS.find((entry) => entry.field === scenePick)?.label} · images/reception`} onCloseClick={() => setScenePick(null)} />
                        <NitroCardContentView overflow="auto">
                            <div className="hotelview-asset-gallery__bar">
                                <div className="hotelview-asset-gallery__current">
                                    {pickedSceneImage ? <img src={resolveImageUrl(pickedSceneImage, imageLibraryUrl, assetUrl)} alt="" /> : <i />}
                                    <span><small>In use</small><strong title={pickedSceneImageLabel}>{pickedSceneImageLabel}</strong></span>
                                </div>
                                {receptionFolder?.uploadEnabled && <>
                                    <button type="button" className="ui-pill ui-pill--sm ui-pill--accent" disabled={!!receptionUpload} onClick={() => receptionFileInput.current?.click()}>{receptionUpload ? `Uploading ${Math.round((receptionUpload.sent / Math.max(1, receptionUpload.total)) * 100)}%` : 'Upload image'}</button>
                                    <input ref={receptionFileInput} type="file" accept={RECEPTION_UPLOAD_ACCEPT} hidden onChange={(event) => { uploadReceptionFile(event.target.files?.[0]); event.target.value = ''; }} />
                                </>}
                            </div>
                            {receptionFolder && !receptionFolder.uploadEnabled && <p className="ui-alert ui-alert--warning hotelview-asset-gallery__note">{receptionFolder.source === 'folder'
                                ? 'Uploads are off: this folder is not writable on the emulator\'s machine.'
                                : 'The emulator could not list this folder: images added to it may be missing here and uploads are off. The assets folder is set in Settings → Reconfigure hotel.'}</p>}
                            {receptionError && <p className="ui-alert ui-alert--error hotelview-asset-gallery__note" role="alert">{receptionError}</p>}
                            {!receptionFolder && <p className="hotelview-asset-gallery__empty">Loading…</p>}
                            <div className="hotelview-asset-gallery__grid">
                                <button type="button" ref={pickedSceneImage ? undefined : pickedTileRef} aria-pressed={!pickedSceneImage} className={`hotelview-asset-tile hotelview-asset-tile--none${pickedSceneImage ? '' : ' is-selected'}`} onClick={() => pickSceneImage(null)}><span>None</span>{!pickedSceneImage && <em className="hotelview-asset-tile__mark">In use</em>}</button>
                                {(receptionFolder?.names ?? []).map((name) => {
                                    const picked = receptionImageName(pickedSceneImage) === name;

                                    return (
                                        <button key={name} type="button" ref={picked ? pickedTileRef : undefined} aria-pressed={picked} className={`hotelview-asset-tile${picked ? ' is-selected' : ''}`} title={name} onClick={() => pickSceneImage(name)}>
                                            <img src={resolveImageUrl(receptionImageTemplate(name), imageLibraryUrl, assetUrl)} alt="" loading="lazy" />
                                            <span>{name}</span>
                                            {picked && <em className="hotelview-asset-tile__mark">In use</em>}
                                        </button>
                                    );
                                })}
                            </div>
                        </NitroCardContentView>
                        </NitroCardView>
                    )}
                    {editingGoal && (() => {
                        const config = parseSlotConfig(editingGoal.configJson);
                        const goal = config.goal || DEFAULT_GOAL;
                        const reward = goal.reward || {};
                        const voteOptions = config.voteOptions;

                        return (
                            <NitroCardView className="hotel-view-editor ui-flat ui-flat--forms w-[560px] max-w-[95vw]" isResizable={false} theme="primary-slim" uniqueKey="hotel-view-goal-editor">
                            <NitroCardHeaderView headerText={`Community goal · slot ${editingGoal.id}`} onCloseClick={closeGoalEditor} />
                            <NitroCardContentView overflow="auto">
                            <form className="hotel-view-editor__form" onSubmit={saveGoal}>
                                <div className="hotelview-editor-preview hotelview-editor-slot-preview">
                                    <span className="hotelview-editor-preview-label">Preview</span>
                                    <div>
                                        <strong>{editingGoal.title || 'Community goal'}</strong>
                                        <div className="hotelview-progress hotelview-goal-progress"><span style={{ width: `${Math.min(100, ((config.goalProgress || 0) / Math.max(1, goal.target)) * 100)}%` }} /><em>{(config.goalProgress || 0).toLocaleString()} / {Math.max(1, goal.target).toLocaleString()} {GOAL_METRICS.find((metric) => metric.value === goal.metric)?.unit}</em></div>
                                        {voteOptions && <div className="hotelview-editor-preview-votes">{voteOptions.slice(0, 2).map((option) => <button key={option.id} type="button">{option.label || `Vote ${option.id}`}</button>)}</div>}
                                    </div>
                                </div>
                                <label>Metric<select value={goal.metric} onChange={(event) => updateGoal({ metric: event.target.value as HotelViewGoalMetric })}>{GOAL_METRICS.map((metric) => <option key={metric.value} value={metric.value}>{metric.label}</option>)}</select></label>
                                <label>Target<input type="number" min="1" value={goal.target || ''} onChange={(event) => updateGoal({ target: Number(event.target.value) || 0 })} /></label>
                                <label>Deadline (optional)<input className="hotelview-countdown-editor-input" value={goalEndsInput} placeholder="DD/MM/YYYY HH:mm" onChange={(event) => setGoalEndsInput(event.target.value)} /></label>
                                <fieldset className="hotelview-vote-reward-panel hotelview-goal-reward-panel"><legend>Reward when the goal is reached</legend>
                                    <p className="hotelview-goal-reward-note">Paid once per user: to the voters when a vote is enabled, otherwise to everyone online or opening the hotel view while the goal is complete.</p>
                                    <label>Badge code<input value={reward.badgeCode || ''} placeholder="badge_code" onChange={(event) => updateGoalReward({ badgeCode: event.target.value || undefined })} /></label>
                                    <label>Furni item ID<input type="number" min="1" value={reward.furniId || ''} placeholder="Optional" onChange={(event) => updateGoalReward({ furniId: event.target.value ? Number(event.target.value) : undefined })} /></label>
                                    <label>Currency type<input type="number" min="0" value={reward.currencyType ?? ''} placeholder="0 = pixels" onChange={(event) => updateGoalReward({ currencyType: event.target.value === '' ? undefined : Number(event.target.value) })} /></label>
                                    <label>Currency quantity<input type="number" min="1" value={reward.currencyAmount || ''} placeholder="Optional" onChange={(event) => updateGoalReward({ currencyAmount: event.target.value ? Number(event.target.value) : undefined })} /></label>
                                </fieldset>
                                <label className="hotelview-editor-toggle"><input type="checkbox" checked={!!voteOptions} onChange={(event) => updateEditingGoalConfig((current) => ({ ...current, voteOptions: event.target.checked ? defaultVoteOptions() : undefined }))} /><span>Community vote: {voteOptions ? 'Enabled' : 'Disabled'}</span></label>
                                {voteOptions && <>
                                    <div className="hotelview-vote-rewards">
                                    {([0, 1] as const).map((index) => <fieldset key={index} className="hotelview-vote-reward-panel"><legend>Vote option {index + 1}</legend>
                                        <label>Label<input value={voteOptions[index]?.label || ''} onChange={(event) => updateVoteOption(index, { label: event.target.value })} /></label>
                                        <label>Badge code<input value={voteOptions[index]?.badgeCode || ''} placeholder="badge_code" onChange={(event) => updateVoteOption(index, { badgeCode: event.target.value })} /></label>
                                        <label>Furni item ID<input type="number" min="1" value={voteOptions[index]?.furniId || ''} placeholder="Optional" onChange={(event) => updateVoteOption(index, { furniId: event.target.value ? Number(event.target.value) : undefined })} /></label>
                                        <label>Currency type<input type="number" min="0" value={voteOptions[index]?.currencyType ?? ''} placeholder="0 = pixels" onChange={(event) => updateVoteOption(index, { currencyType: event.target.value === '' ? undefined : Number(event.target.value) })} /></label>
                                        <label>Currency quantity<input type="number" min="1" value={voteOptions[index]?.currencyAmount || ''} placeholder="Optional" onChange={(event) => updateVoteOption(index, { currencyAmount: event.target.value ? Number(event.target.value) : undefined })} /></label>
                                    </fieldset>)}
                                    </div>
                                </>}
                                <button className="hotelview-reset-votes" type="button" onClick={() => resetCommunityGoalVotes(editingGoal.id)}>Reset votes and paid rewards</button>
                                <footer className="ui-actions"><button type="button" className="ui-pill" onClick={closeGoalEditor}>Cancel</button><button type="submit" className="ui-pill ui-pill--accent">Save goal</button></footer>
                            </form>
                            </NitroCardContentView>
                            </NitroCardView>
                        );
                    })()}
                </div>
            </div>
            {hallOfFameShown && <div className="hotelview-figures"><div ref={figuresRef} className="hotelview-hall-of-fame-free">{hallOfFameUsers.map((user, index) => (isHallOfFamePlaced(index) ? renderHallOfFameUser(user, index, true) : null))}</div></div>}
        </div>
    );
};
