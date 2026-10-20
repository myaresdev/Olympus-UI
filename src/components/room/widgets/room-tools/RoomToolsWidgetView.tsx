import { CreateLinkEvent, GetGuestRoomResultEvent, GetRoomEngine, RateFlatMessageComposer, RoomEngineEvent, RoomGeometry } from '@olympus/renderer';
import { AnimatePresence, motion } from 'framer-motion';
import { CSSProperties, FC, useEffect, useRef, useState } from 'react';
import { GetConfigurationValue, GetLocalStorage, LocalizeText, SendMessageComposer, SetLocalStorage, TryVisitRoom } from '../../../../api';
import { useMessageEvent, useNavigatorData, useNitroEvent, useRoom } from '../../../../hooks';
import { classNames } from '../../../../layout';
import { getRegisteredPlugins, INitroPlugin, subscribePlugins } from '../../../plugins/NitroPluginApi';
import { applyRoomZoom } from './roomZoom.helpers';

interface RoomHistoryEntry {
    roomId: number;
    roomName: string;
}

const ROOM_HISTORY_KEY = 'nitro.room.history';

// The rail covers the room, so it opens only when asked to and then stays open
// across rooms and sessions until the same handle closes it again.
const ROOM_TOOLS_OPEN_KEY = 'nitro.room.tools.open';
const ROOM_HISTORY_MAX = 10;
const ROOM_NAME_MAX = 80;
const ROOM_ZOOM_SCALES = [0.5, 1, 2, 4, 8, 16];

const readRoomHistory = (): RoomHistoryEntry[] => {
    try {
        const raw = window.localStorage.getItem(ROOM_HISTORY_KEY);
        if (!raw) return [];

        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];

        return parsed
            .filter((entry) => entry && Number.isInteger(entry.roomId) && entry.roomId > 0 && typeof entry.roomName === 'string')
            .slice(-ROOM_HISTORY_MAX)
            .map((entry) => ({ roomId: entry.roomId, roomName: entry.roomName.slice(0, ROOM_NAME_MAX) }));
    } catch {
        return [];
    }
};

const getNearestZoomScale = (scale: number) => {
    if (Number.isNaN(scale) || scale <= 0) return 1;

    return ROOM_ZOOM_SCALES.reduce((nearest, current) => (Math.abs(current - scale) < Math.abs(nearest - scale) ? current : nearest), ROOM_ZOOM_SCALES[0]);
};

const getNextZoomScale = (scale: number, direction: number) => {
    const currentScale = getNearestZoomScale(scale);

    if (direction > 0) {
        return ROOM_ZOOM_SCALES.find((zoomScale) => zoomScale > currentScale + 0.001) ?? currentScale;
    }

    if (direction < 0) {
        return [...ROOM_ZOOM_SCALES].reverse().find((zoomScale) => zoomScale < currentScale - 0.001) ?? currentScale;
    }

    return currentScale;
};

/* The room as the navigator draws it: two walls meeting at the back edge, the
   floor in front. The floor is a fill of its own so a state can recolour it. */
const RoomGlyph: FC = () => (
    <svg className="room-history-glyph room-history-glyph--room" viewBox="0 0 24 24" aria-hidden="true">
        <path className="room-history-glyph-floor" d="M12 12 21 17 12 22 3 17Z" />
        <path d="M12 2 21 7v10l-9 5-9-5V7Zm0 0v10M3 17l9-5 9 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
);

/* Zoom 1, 2, 3... for the integer scales; below 1 the scale itself (Zoom 0.5), not a Zoom 0. */
export const getZoomText = (scale: number) => {
    const nearest = getNearestZoomScale(scale);

    if (nearest < 1) return nearest.toString();

    return (Math.round(Math.log(nearest) / Math.LN2) + 1).toString();
};

export const RoomToolsWidgetView: FC<{}> = (props) => {
    const [zoomScale, setZoomScale] = useState<number>(1);
    const [hasLikedRoom, setHasLikedRoom] = useState<boolean>(false);
    const [isToolsOpen, setIsToolsOpen] = useState<boolean>(() => GetLocalStorage<boolean>(ROOM_TOOLS_OPEN_KEY) === true);
    const [isOpenHistory, setIsOpenHistory] = useState<boolean>(false);
    const [roomHistory, setRoomHistory] = useState<RoomHistoryEntry[]>([]);
    const [plugins, setPlugins] = useState<INitroPlugin[]>([]);
    const [collapsedRailHeight, setCollapsedRailHeight] = useState<number>(0);
    const railRef = useRef<HTMLDivElement>(null);
    const { navigatorData } = useNavigatorData();
    const { roomSession = null } = useRoom();

    useEffect(() => {
        setPlugins(getRegisteredPlugins());
        return subscribePlugins(() => setPlugins(getRegisteredPlugins()));
    }, []);

    const getLogicalZoomScale = () => {
        if (!roomSession) return 1;

        const displayScale = GetRoomEngine().getRoomInstanceRenderingCanvasScale(roomSession.roomId, 1);
        const geometry = GetRoomEngine().getRoomInstanceGeometry(roomSession.roomId, 1);
        const geometryRatio = geometry ? geometry.scale / RoomGeometry.SCALE_ZOOMED_IN : 1;

        return getNearestZoomScale(displayScale * geometryRatio);
    };

    const applyZoomScale = (logicalScale: number) => {
        if (!roomSession) return;

        applyRoomZoom(roomSession.roomId, logicalScale);
        setZoomScale(logicalScale);
    };

    const updateZoomScale = () => {
        if (!roomSession) return;

        setZoomScale(getLogicalZoomScale());
    };

    const zoomRoom = (direction: number) => {
        if (!roomSession || direction === 0) return;

        if (!GetConfigurationValue('room.zoom.enabled', true)) {
            const geometry = GetRoomEngine().getRoomInstanceGeometry(roomSession.roomId, 1);
            if (!geometry) return;

            if (direction > 0) geometry.performZoomIn();
            else geometry.performZoomOut();

            setZoomScale(direction > 0 ? 2 : 1);
            return;
        }

        const currentScale = getLogicalZoomScale();
        const nextScale = getNextZoomScale(currentScale, direction);

        if (Math.abs(nextScale - currentScale) <= 0.001) return;

        applyZoomScale(nextScale);
    };

    const handleToolClick = (action: string, value?: string) => {
        if (!roomSession) return;

        switch (action) {
            case 'settings':
                CreateLinkEvent('navigator/toggle-room-info');
                return;
            case 'zoom_in':
                zoomRoom(1);
                return;
            case 'zoom_out':
                zoomRoom(-1);
                return;
            case 'chat_history':
                CreateLinkEvent('chat-history/toggle');
                return;
            case 'like_room':
                if (hasLikedRoom) return;
                SendMessageComposer(new RateFlatMessageComposer(1));
                setHasLikedRoom(true);
                return;
            case 'toggle_room_link':
                CreateLinkEvent('navigator/toggle-room-link');
                return;
            case 'room_history':
                if (roomHistory.length > 0) setIsOpenHistory((prev) => !prev);
                return;
            case 'room_history_back':
                const prevIndex = roomHistory.findIndex((room) => room.roomId === navigatorData.currentRoomId) - 1;
                if (prevIndex >= 0) TryVisitRoom(roomHistory[prevIndex].roomId);
                return;
            case 'room_history_next':
                const nextIndex = roomHistory.findIndex((room) => room.roomId === navigatorData.currentRoomId) + 1;
                if (nextIndex < roomHistory.length) TryVisitRoom(roomHistory[nextIndex].roomId);
                return;
        }
    };

    // Collapsing unmounts the rail, so its height is captured first: the handle
    // stays on the same pixel instead of dropping to the container edge.
    const toggleTools = () => {
        if (isToolsOpen && railRef.current) setCollapsedRailHeight(railRef.current.offsetHeight);

        const nextValue = !isToolsOpen;

        setIsToolsOpen(nextValue);
        SetLocalStorage(ROOM_TOOLS_OPEN_KEY, nextValue);
    };

    const currentRoomHistoryIndex = navigatorData ? roomHistory.findIndex((room) => room.roomId === navigatorData.currentRoomId) : -1;
    const hasHistory = roomHistory.length > 0;
    const canGoBack = currentRoomHistoryIndex > 0;
    const canGoNext = currentRoomHistoryIndex !== -1 && currentRoomHistoryIndex < roomHistory.length - 1;

    const onChangeRoomHistory = (roomId: number, roomName: string) => {
        if (!Number.isInteger(roomId) || roomId <= 0) return;

        let newStorage = readRoomHistory();
        if (newStorage.some((room) => room.roomId === roomId)) return;

        if (newStorage.length >= ROOM_HISTORY_MAX) newStorage.shift();
        newStorage = [...newStorage, { roomId, roomName: (roomName || '').slice(0, ROOM_NAME_MAX) }];

        setRoomHistory(newStorage);
        SetLocalStorage(ROOM_HISTORY_KEY, newStorage);
    };

    useMessageEvent<GetGuestRoomResultEvent>(GetGuestRoomResultEvent, (event) => {
        const parser = event.getParser();
        if (!parser.roomEnter || parser.data.roomId !== roomSession.roomId) return;

        onChangeRoomHistory(parser.data.roomId, parser.data.roomName);
    });

    useEffect(() => {
        setRoomHistory(readRoomHistory());
    }, []);

    useEffect(() => {
        setHasLikedRoom(false);
        updateZoomScale();
    }, [roomSession?.roomId]);

    // The renderer can be zoomed from outside this toolbar (keyboard shortcuts,
    // other widgets), so resync the displayed level whenever the engine reports it.
    useNitroEvent<RoomEngineEvent>(RoomEngineEvent.ROOM_ZOOMED, (event) => {
        if (!roomSession || event.roomId !== roomSession.roomId) return;

        updateZoomScale();
    });

    const tools = [
        { action: 'settings', icon: 'icon-cog', label: LocalizeText('room.settings.button.text') },
        { action: 'chat_history', icon: 'icon-chat-history', label: LocalizeText('room.chathistory.button.text') },
        ...(navigatorData.canRate || hasLikedRoom ? [{ action: 'like_room', icon: 'icon-like-room', label: LocalizeText('room.like.button.text'), disabled: hasLikedRoom }] : []),
        { action: 'toggle_room_link', icon: 'icon-room-link', label: LocalizeText('navigator.embed.caption') }
    ];

    const canZoomIn = getNextZoomScale(zoomScale, 1) !== getNearestZoomScale(zoomScale);
    const canZoomOut = getNextZoomScale(zoomScale, -1) !== getNearestZoomScale(zoomScale);

    return (
        <div
            className={classNames('nitro-room-tools-container', !isToolsOpen && 'is-collapsed')}
            style={{ '--room-tools-rail-height': `${collapsedRailHeight}px` } as CSSProperties}
        >
            <button aria-expanded={isToolsOpen} className="room-tools-collapse-toggle" type="button" onClick={toggleTools}>
                {isToolsOpen ? '‹' : '›'}
            </button>
            {isToolsOpen && (
                <div className="nitro-room-tools" ref={railRef}>
                    <div className="room-tools-zoom-row">
                        <span>{LocalizeText('room.zoom.text', ['zoom_level'], [getZoomText(zoomScale)])}</span>
                        <button className="room-tools-zoom-button" type="button" title={LocalizeText('room.zoom.zoom_in.tooltip')} disabled={!canZoomIn} onClick={() => handleToolClick('zoom_in')}>
                            +
                        </button>
                        <button className="room-tools-zoom-button" type="button" title={LocalizeText('room.zoom.zoom_out.tooltip')} disabled={!canZoomOut} onClick={() => handleToolClick('zoom_out')}>
                            -
                        </button>
                    </div>
                    {tools.map((tool) => (
                        <div
                            key={tool.action}
                            className={classNames('room-tool-row', tool.disabled && 'is-disabled')}
                            title={tool.label}
                            onClick={() => !tool.disabled && handleToolClick(tool.action)}
                        >
                            <div className={classNames('nitro-icon', tool.icon)} />
                            <span className="room-tool-label">{tool.label}</span>
                        </div>
                    ))}
                    {plugins.map((plugin) => (
                        <div
                            key={plugin.name}
                            className="room-tool-row"
                            title={plugin.label}
                            onClick={() => plugin.onOpen()}
                        >
                            <div className={classNames('nitro-icon', plugin.icon || 'icon-cog')} />
                            <span className="room-tool-label">{plugin.label}</span>
                        </div>
                    ))}
                    <div className="room-history-controls" role="group" aria-label={LocalizeText('room.history.button.tooltip')}>
                        <button
                            type="button"
                            className="room-history-button"
                            title={LocalizeText('room.history.button.back.tooltip')}
                            disabled={!canGoBack}
                            onClick={() => handleToolClick('room_history_back')}
                        >
                            <svg className="room-history-glyph" viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                        <button
                            type="button"
                            className={classNames('room-history-button room-history-button--list', isOpenHistory && 'is-open')}
                            title={LocalizeText('room.history.button.tooltip')}
                            aria-expanded={isOpenHistory}
                            disabled={!hasHistory}
                            onClick={() => handleToolClick('room_history')}
                        >
                            <RoomGlyph />
                        </button>
                        <button
                            type="button"
                            className="room-history-button"
                            title={LocalizeText('room.history.button.forward.tooltip')}
                            disabled={!canGoNext}
                            onClick={() => handleToolClick('room_history_next')}
                        >
                            <svg className="room-history-glyph" viewBox="0 0 24 24" aria-hidden="true">
                                <path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}
            <AnimatePresence>
                {isOpenHistory && isToolsOpen && (
                    <motion.div
                        initial={{ x: -100 }}
                        animate={{ x: 0 }}
                        exit={{ x: -100 }}
                        transition={{ duration: 0.3 }}
                        className="nitro-room-tools-history"
                    >
                        <div className="nitro-room-history">
                            <div className="room-history-head">
                                <RoomGlyph />
                                <span className="room-history-title">{LocalizeText('room.history.title')}</span>
                            </div>
                            <ol className="room-history-list">
                                {roomHistory.map((history) => {
                                    const isCurrent = history.roomId === navigatorData.currentRoomId;

                                    return (
                                        <li key={history.roomId} className={classNames('room-history-step', isCurrent && 'room-history-step--current')}>
                                            <button
                                                type="button"
                                                className={classNames('room-history-item', isCurrent && 'room-history-item--current')}
                                                aria-current={isCurrent ? 'true' : undefined}
                                                title={history.roomName}
                                                onClick={() => !isCurrent && TryVisitRoom(history.roomId)}
                                            >
                                                <span className="room-history-name">{history.roomName}</span>
                                                {isCurrent && <span className="room-history-here">{LocalizeText('room.history.current')}</span>}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ol>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};
