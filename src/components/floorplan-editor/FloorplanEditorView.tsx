import {
    AddLinkEventTracker,
    convertNumbersForSaving,
    convertSettingToNumber,
    FloorHeightMapEvent,
    GetOccupiedTilesMessageComposer,
    GetRoomEngine,
    GetRoomEntryTileMessageComposer,
    ILinkEventTracker,
    IRoomAmbient,
    RemoveLinkEventTracker,
    RoomAmbientEvent,
    RoomEngineEvent,
    RoomEntryTileMessageEvent,
    RoomId,
    RoomOccupiedTilesMessageEvent,
    RoomSurfaceStyleEvent,
    RoomVisualizationSettingsEvent,
    SetRoomAmbientComposer,
    SetRoomSurfaceStyleComposer,
    UpdateFloorPropertiesMessageComposer
} from '@olympus/renderer';
import { FC, useEffect, useMemo, useRef, useState } from 'react';
import { FaBolt, FaBoxOpen, FaUser } from 'react-icons/fa';
import {
    DEFAULT_ROOM_AMBIENT,
    DispatchUiEvent,
    GetLocalStorage,
    LocalizeText,
    localizeWithFallback,
    normalizeRoomAmbient,
    RoomWidgetUpdateRoomBackgroundPreviewEvent,
    sameRoomAmbient,
    SendMessageComposer,
    SetLocalStorage
} from '../../api';
import floorplanLogo from '../../assets/images/floorplaneditor/door-direction-0.png';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useMessageEvent, useNitroEvent } from '../../hooks';
import { useFloorplanAvatars } from '../../hooks/rooms/widgets/useFloorplanAvatars';
import { useFloorplanLiveSync } from '../../hooks/rooms/widgets/useFloorplanLiveSync';
import { useFloorplanReducer } from './hooks/useFloorplanReducer';
import { DEFAULT_SURFACE, MIN_WALL_HEIGHT } from './state/constants';
import { serializeTilemap } from './state/encoding';
import { sameSurface } from './state/reducer';
import { areaCount } from './state/selectors';
import { EntryDir, SurfaceStyle, ThicknessLevel } from './state/types';
import { Floorplan3DView } from './views/Floorplan3DView';
import { FloorplanCanvasSVG } from './views/FloorplanCanvasSVG';
import { FloorplanHeightPicker } from './views/FloorplanHeightPicker';
import { FloorplanImportExport } from './views/FloorplanImportExport';
import { FloorplanOptionsPanel } from './views/FloorplanOptionsPanel';
import { FloorplanToolbar } from './views/FloorplanToolbar';

export type FloorplanEditorExternalSession = {
    tilemap: string;
    occupiedTiles?: boolean[][];
    title?: string;
    onClose: () => void;
    onSave: (tilemap: string) => void;
};

type Props = {
    externalSession?: FloorplanEditorExternalSession;
};

export const PREVIEW_3D_STORAGE_KEY = 'olympus-ui.floorplan.preview3d';

const readPreview3dPreference = (): boolean => {
    try {
        return GetLocalStorage<boolean>(PREVIEW_3D_STORAGE_KEY) === true;
    } catch {
        return false;
    }
};

export const AVATARS_STORAGE_KEY = 'olympus-ui.floorplan.avatars';

const readAvatarsPreference = (): boolean => {
    try {
        return GetLocalStorage<boolean>(AVATARS_STORAGE_KEY) !== false;
    } catch {
        return true;
    }
};

const clampThickness = (v: number): ThicknessLevel => {
    if (v <= 0) return 0;
    if (v >= 3) return 3;
    return (v | 0) as ThicknessLevel;
};

const applySurfaceToRenderer = (surface: SurfaceStyle) => {
    const engine = GetRoomEngine();
    if (!engine || typeof engine.updateRoomSurfaceStyle !== 'function') return;
    engine.updateRoomSurfaceStyle(engine.activeRoomId, surface);
};

export const FloorplanEditorView: FC<Props> = ({ externalSession }) => {
    const [roomVisible, setRoomVisible] = useState(false);
    const [importExportVisible, setImportExportVisible] = useState(false);
    const [liveSync, setLiveSync] = useState(true);
    const [panMode, setPanMode] = useState(false);
    const [preview3d, setPreview3d] = useState(readPreview3dPreference);
    const [autoPickup, setAutoPickup] = useState(false);
    const [showAvatars, setShowAvatars] = useState(readAvatarsPreference);
    const { state, dispatch, loadFromServer, undo, redo, canUndo, canRedo } = useFloorplanReducer();
    const isExternal = !!externalSession;
    const isVisible = isExternal || roomVisible;
    const originalRef = useRef<{
        tilemap: string;
        entryPoint: [number, number];
        entryPointDir: number;
        thicknessWall: ThicknessLevel;
        thicknessFloor: ThicknessLevel;
        wallHeight: number;
        surface: SurfaceStyle;
        ambient: IRoomAmbient;
    } | null>(null);

    const area = useMemo(() => areaCount(state.tiles), [state.tiles]);

    const { setBaseline, mergeBaseline, revert: revertLivePreview } = useFloorplanLiveSync({ enabled: !isExternal && liveSync && isVisible, state });
    const avatars = useFloorplanAvatars({ enabled: !isExternal && showAvatars && isVisible });

    useNitroEvent<RoomEngineEvent>(RoomEngineEvent.DISPOSED, (event) => {
        if (isExternal || RoomId.isRoomPreviewerId(event?.roomId)) return;
        setRoomVisible(false);
        // The server sends 4835 and 4837 only for rooms with a custom style or ambient:
        // without this reset the next room would open with those of the one just left.
        if (originalRef.current) originalRef.current = { ...originalRef.current, surface: { ...DEFAULT_SURFACE }, ambient: DEFAULT_ROOM_AMBIENT };
        dispatch({ type: 'SET_SURFACE', ...DEFAULT_SURFACE, source: 'remote' });
        dispatch({ type: 'SET_AMBIENT', ambient: DEFAULT_ROOM_AMBIENT, source: 'remote' });
    });

    useEffect(() => {
        if (!externalSession) return;

        const rows = externalSession.tilemap.split(/\r\n|\r|\n/).filter((row) => row.length > 0);
        let entryPoint: [number, number] = [0, 0];
        outer: for (let y = 0; y < rows.length; y++) {
            for (let x = 0; x < rows[y].length; x++) {
                if (rows[y].charAt(x).toLowerCase() === 'x') continue;
                entryPoint = [x, y];
                break outer;
            }
        }

        const settings = {
            tilemap: externalSession.tilemap,
            entryPoint,
            entryPointDir: 2,
            thicknessWall: 1 as ThicknessLevel,
            thicknessFloor: 1 as ThicknessLevel,
            wallHeight: MIN_WALL_HEIGHT,
            surface: { ...DEFAULT_SURFACE },
            ambient: DEFAULT_ROOM_AMBIENT
        };
        originalRef.current = settings;
        loadFromServer(settings);
        if (externalSession.occupiedTiles) dispatch({ type: 'SET_OCCUPIED_TILES', map: externalSession.occupiedTiles, locked: true });
    }, [dispatch, externalSession?.occupiedTiles, externalSession?.tilemap, loadFromServer]);

    useEffect(() => {
        if (!isVisible || isExternal) return;
        SendMessageComposer(new GetRoomEntryTileMessageComposer());
        // Ask the server which tiles currently hold furniture so they can be
        // marked in the grid.
        SendMessageComposer(new GetOccupiedTilesMessageComposer());
    }, [isExternal, isVisible]);

    useMessageEvent<RoomOccupiedTilesMessageEvent>(RoomOccupiedTilesMessageEvent, (event) => {
        if (isExternal) return;
        dispatch({ type: 'SET_OCCUPIED_TILES', map: event.getParser().blockedTilesMap });
    });

    useMessageEvent<RoomEntryTileMessageEvent>(RoomEntryTileMessageEvent, (event) => {
        if (isExternal) return;
        const parser = event.getParser();
        originalRef.current = {
            tilemap: originalRef.current?.tilemap ?? '',
            entryPoint: [parser.x, parser.y],
            entryPointDir: parser.direction,
            thicknessWall: originalRef.current?.thicknessWall ?? 1,
            thicknessFloor: originalRef.current?.thicknessFloor ?? 1,
            wallHeight: originalRef.current?.wallHeight ?? -1,
            surface: originalRef.current?.surface ?? { ...DEFAULT_SURFACE },
            ambient: originalRef.current?.ambient ?? DEFAULT_ROOM_AMBIENT
        };
        dispatch({ type: 'SET_DOOR', x: parser.x, y: parser.y, source: 'remote' });
        dispatch({ type: 'SET_DOOR_DIR', dir: ((parser.direction | 0) & 7) as EntryDir, source: 'remote' });
        mergeBaseline({ doorX: parser.x, doorY: parser.y, doorDir: (parser.direction | 0) & 7 });
    });

    useMessageEvent<FloorHeightMapEvent>(FloorHeightMapEvent, (event) => {
        if (isExternal) return;
        const parser = event.getParser();
        originalRef.current = {
            tilemap: parser.model,
            entryPoint: originalRef.current?.entryPoint ?? [0, 0],
            entryPointDir: originalRef.current?.entryPointDir ?? 2,
            thicknessWall: originalRef.current?.thicknessWall ?? 1,
            thicknessFloor: originalRef.current?.thicknessFloor ?? 1,
            wallHeight: parser.wallHeight + 1,
            surface: originalRef.current?.surface ?? { ...DEFAULT_SURFACE },
            ambient: originalRef.current?.ambient ?? DEFAULT_ROOM_AMBIENT
        };
        loadFromServer({
            tilemap: parser.model,
            entryPoint: originalRef.current.entryPoint,
            entryPointDir: originalRef.current.entryPointDir,
            thicknessWall: originalRef.current.thicknessWall,
            thicknessFloor: originalRef.current.thicknessFloor,
            wallHeight: parser.wallHeight + 1,
            surface: originalRef.current.surface,
            ambient: originalRef.current.ambient
        });
        setBaseline({
            tilemap: parser.model,
            doorX: originalRef.current.entryPoint[0],
            doorY: originalRef.current.entryPoint[1],
            doorDir: originalRef.current.entryPointDir,
            thicknessWall: originalRef.current.thicknessWall,
            thicknessFloor: originalRef.current.thicknessFloor,
            wallHeight: parser.wallHeight + 1
        });
    });

    useMessageEvent<RoomVisualizationSettingsEvent>(RoomVisualizationSettingsEvent, (event) => {
        if (isExternal) return;
        const parser = event.getParser();
        const wall = clampThickness(convertSettingToNumber(parser.thicknessWall));
        const floor = clampThickness(convertSettingToNumber(parser.thicknessFloor));
        originalRef.current = {
            tilemap: originalRef.current?.tilemap ?? '',
            entryPoint: originalRef.current?.entryPoint ?? [0, 0],
            entryPointDir: originalRef.current?.entryPointDir ?? 2,
            thicknessWall: wall,
            thicknessFloor: floor,
            wallHeight: originalRef.current?.wallHeight ?? -1,
            surface: originalRef.current?.surface ?? { ...DEFAULT_SURFACE },
            ambient: originalRef.current?.ambient ?? DEFAULT_ROOM_AMBIENT
        };
        dispatch({ type: 'SET_THICKNESS', wall, floor, source: 'remote' });
        mergeBaseline({ thicknessWall: wall, thicknessFloor: floor });
    });

    useMessageEvent<RoomSurfaceStyleEvent>(RoomSurfaceStyleEvent, (event) => {
        if (isExternal) return;
        const surface: SurfaceStyle = { ...event.getParser().style };
        originalRef.current = {
            tilemap: originalRef.current?.tilemap ?? '',
            entryPoint: originalRef.current?.entryPoint ?? [0, 0],
            entryPointDir: originalRef.current?.entryPointDir ?? 2,
            thicknessWall: originalRef.current?.thicknessWall ?? 1,
            thicknessFloor: originalRef.current?.thicknessFloor ?? 1,
            wallHeight: originalRef.current?.wallHeight ?? -1,
            surface,
            ambient: originalRef.current?.ambient ?? DEFAULT_ROOM_AMBIENT
        };
        dispatch({ type: 'SET_SURFACE', ...surface, source: 'remote' });
    });

    useMessageEvent<RoomAmbientEvent>(RoomAmbientEvent, (event) => {
        if (isExternal) return;
        const ambient = normalizeRoomAmbient(event.getParser().ambient);
        originalRef.current = {
            tilemap: originalRef.current?.tilemap ?? '',
            entryPoint: originalRef.current?.entryPoint ?? [0, 0],
            entryPointDir: originalRef.current?.entryPointDir ?? 2,
            thicknessWall: originalRef.current?.thicknessWall ?? 1,
            thicknessFloor: originalRef.current?.thicknessFloor ?? 1,
            wallHeight: originalRef.current?.wallHeight ?? -1,
            surface: originalRef.current?.surface ?? { ...DEFAULT_SURFACE },
            ambient
        };
        dispatch({ type: 'SET_AMBIENT', ambient, source: 'remote' });
    });

    // Live preview of opacity/tint in the room; the server echoes 4835 on save,
    // so after a revert or a remote update this re-applies the same style (no-op).
    useEffect(() => {
        if (!isVisible || isExternal) return;
        applySurfaceToRenderer(state.surface);
    }, [isExternal, isVisible, state.surface]);

    // The colour behind the room is painted by useRoomBackground, not by the engine:
    // it shows the unsaved one for as long as the editor is open.
    useEffect(() => {
        if (!isVisible || isExternal) return;
        DispatchUiEvent(new RoomWidgetUpdateRoomBackgroundPreviewEvent(RoomWidgetUpdateRoomBackgroundPreviewEvent.PREVIEW, state.surface.backgroundColor));
        return () => {
            DispatchUiEvent(new RoomWidgetUpdateRoomBackgroundPreviewEvent(RoomWidgetUpdateRoomBackgroundPreviewEvent.CLEAR_PREVIEW));
        };
    }, [isExternal, isVisible, state.surface.backgroundColor]);

    useEffect(() => {
        if (!isVisible) return;
        const handler = (e: KeyboardEvent) => {
            if (!(e.ctrlKey || e.metaKey)) return;
            const target = e.target as HTMLElement | null;
            const tag = target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
            const key = e.key.toLowerCase();
            if (key === 'z' && !e.shiftKey) {
                e.preventDefault();
                undo();
            } else if ((key === 'z' && e.shiftKey) || key === 'y') {
                e.preventDefault();
                redo();
            }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [isVisible, undo, redo]);

    useEffect(() => {
        if (isExternal) return;
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');
                if (parts.length < 2) return;
                switch (parts[1]) {
                    case 'show':
                        setRoomVisible(true);
                        return;
                    case 'hide':
                        setRoomVisible(false);
                        return;
                    case 'toggle':
                        setRoomVisible((v) => !v);
                        return;
                }
            },
            eventUrlPrefix: 'floor-editor/'
        };
        AddLinkEventTracker(linkTracker);
        return () => RemoveLinkEventTracker(linkTracker);
    }, [isExternal]);

    const choosePreview = (use3d: boolean) => {
        setPreview3d(use3d);
        try {
            SetLocalStorage(PREVIEW_3D_STORAGE_KEY, use3d);
        } catch {
        }
    };

    const toggleAvatars = () => {
        const next = !showAvatars;
        setShowAvatars(next);
        try {
            SetLocalStorage(AVATARS_STORAGE_KEY, next);
        } catch {
        }
    };

    const sendSurfaceStyleIfChanged = () => {
        const original = originalRef.current?.surface ?? DEFAULT_SURFACE;
        if (sameSurface(state.surface, original)) return;
        SendMessageComposer(new SetRoomSurfaceStyleComposer(state.surface));
    };

    const sendAmbientIfChanged = () => {
        if (sameRoomAmbient(state.ambient, originalRef.current?.ambient ?? DEFAULT_ROOM_AMBIENT)) return;
        SendMessageComposer(new SetRoomAmbientComposer(state.ambient));
    };

    const saveFloorChanges = () => {
        if (externalSession) {
            externalSession.onSave(serializeTilemap(state.tiles));
            externalSession.onClose();
            return;
        }

        sendSurfaceStyleIfChanged();
        sendAmbientIfChanged();
        SendMessageComposer(
            new UpdateFloorPropertiesMessageComposer(
                serializeTilemap(state.tiles),
                state.door.x,
                state.door.y,
                state.door.dir,
                convertNumbersForSaving(state.thickness.wall),
                convertNumbersForSaving(state.thickness.floor),
                state.wallHeight - 1,
                autoPickup
            )
        );
    };

    const revertChanges = () => {
        const o = originalRef.current;
        if (!o) return;
        loadFromServer(o);
        if (!isExternal && liveSync) revertLivePreview();
    };

    const closeEditor = () => {
        setImportExportVisible(false);
        if (externalSession) {
            externalSession.onClose();
            return;
        }
        const original = originalRef.current?.surface;
        if (original && !sameSurface(state.surface, original)) {
            dispatch({ type: 'SET_SURFACE', ...original, source: 'remote' });
            applySurfaceToRenderer(original);
        }
        // The room itself falls back to its saved ambient as soon as the card unmounts.
        const originalAmbient = originalRef.current?.ambient;
        if (originalAmbient) dispatch({ type: 'SET_AMBIENT', ambient: originalAmbient, source: 'remote' });
        setRoomVisible(false);
    };

    return (
        <>
            {isVisible && (
                <NitroCardView uniqueKey="floorpan-editor" className="nitro-floorplan-editor min-w-0 w-[860px]" isResizable={false}>
                    <NitroCardHeaderView headerText="" onCloseClick={closeEditor}>
                        <div className="nitro-floorplan-editor__brand">
                            <div className="nitro-floorplan-editor__brand-icon">
                                <img alt="" draggable={false} src={floorplanLogo} />
                            </div>
                            <div className="nitro-floorplan-editor__brand-copy">
                                <span className="nitro-floorplan-editor__brand-title">{externalSession?.title ?? LocalizeText('floor.plan.editor.title')}</span>
                                <span className="nitro-floorplan-editor__brand-subtitle">
                                    Area {area.total} ({area.walkable} tiles)
                                </span>
                            </div>
                        </div>
                    </NitroCardHeaderView>
                    <NitroCardContentView overflow="hidden" className="nitro-floorplan-editor__content">
                        <div className="nitro-floorplan-editor__topbar">
                            <FloorplanToolbar
                                state={state}
                                dispatch={dispatch}
                                canUndo={canUndo}
                                canRedo={canRedo}
                                onUndo={undo}
                                onRedo={redo}
                                panMode={panMode}
                                setPanMode={setPanMode}
                                includeDoor={!isExternal}
                            />
                            <div className="nitro-floorplan-editor__group nitro-floorplan-editor__group--end">
                                <div className="nitro-floorplan-editor__segments" role="group" aria-label={LocalizeText('floor.plan.editor.preview.mode')} data-testid="floorplan-view-switch">
                                    <button
                                        type="button"
                                        data-testid="floorplan-view-2d"
                                        className={`nitro-floorplan-editor__segment${preview3d ? '' : ' is-active'}`}
                                        aria-pressed={!preview3d}
                                        title={LocalizeText('floor.plan.editor.preview.2d.title')}
                                        onClick={() => choosePreview(false)}
                                    >
                                        2D
                                    </button>
                                    <button
                                        type="button"
                                        data-testid="floorplan-view-3d"
                                        className={`nitro-floorplan-editor__segment${preview3d ? ' is-active' : ''}`}
                                        aria-pressed={preview3d}
                                        title={LocalizeText('floor.plan.editor.preview.3d.title')}
                                        onClick={() => choosePreview(true)}
                                    >
                                        3D
                                    </button>
                                </div>
                                {!isExternal && (
                                    <button
                                        type="button"
                                        data-testid="floorplan-live"
                                        className={`nitro-floorplan-editor__pill nitro-floorplan-editor__pill--toggle is-live${liveSync ? ' is-on' : ''}`}
                                        aria-pressed={liveSync}
                                        title={localizeWithFallback('floor.plan.editor.live.title', 'Anteprima nella stanza mentre disegni (non salva)')}
                                        onClick={() => setLiveSync((v) => !v)}
                                    >
                                        <FaBolt />
                                        <span>{localizeWithFallback('floor.plan.editor.live', 'Anteprima live')}</span>
                                    </button>
                                )}
                                {!isExternal && (
                                    <button
                                        type="button"
                                        data-testid="floorplan-avatars"
                                        className={`nitro-floorplan-editor__pill nitro-floorplan-editor__pill--toggle${showAvatars ? ' is-on' : ''}`}
                                        aria-pressed={showAvatars}
                                        title={localizeWithFallback('floor.plan.editor.avatars.title', 'Mostra dove si trovano gli utenti nella stanza')}
                                        onClick={toggleAvatars}
                                    >
                                        <FaUser />
                                        <span>{localizeWithFallback('floor.plan.editor.avatars', 'Avatar')}</span>
                                    </button>
                                )}
                            </div>
                        </div>
                        <div className="nitro-floorplan-editor__body">
                            <div className="nitro-floorplan-editor__stage">
                                <FloorplanHeightPicker selectedH={state.brush.h} onSelect={(h) => dispatch({ type: 'BRUSH_SET', h })} />
                                {preview3d ? (
                                    <Floorplan3DView state={state} dispatch={dispatch} panMode={panMode} avatars={avatars} />
                                ) : (
                                    <FloorplanCanvasSVG state={state} dispatch={dispatch} panMode={panMode} avatars={avatars} />
                                )}
                            </div>
                            {!isExternal && <FloorplanOptionsPanel state={state} dispatch={dispatch} />}
                        </div>
                        <div className="nitro-floorplan-editor__actions">
                            <button type="button" className="nitro-floorplan-editor__pill nitro-floorplan-editor__pill--danger" onClick={revertChanges}>
                                <span>{LocalizeText('floor.plan.editor.reload')}</span>
                            </button>
                            <div className="nitro-floorplan-editor__actions-end">
                                {!isExternal && (
                                    <>
                                        <button
                                            type="button"
                                            data-testid="floorplan-pickup"
                                            className={`nitro-floorplan-editor__pill nitro-floorplan-editor__pill--toggle${autoPickup ? ' is-on' : ''}`}
                                            aria-pressed={autoPickup}
                                            title={localizeWithFallback('floor.plan.editor.pickup.title', "Accesa: i furni sulle caselle eliminate tornano nell'inventario del proprietario. Spenta: restano dove sono. Se cambia solo l'altezza, i furni seguono la casella.")}
                                            onClick={() => setAutoPickup((v) => !v)}
                                        >
                                            <FaBoxOpen />
                                            <span>{localizeWithFallback('floor.plan.editor.pickup', 'Raccogli furni')}</span>
                                        </button>
                                        <span className="nitro-floorplan-editor__divider" />
                                    </>
                                )}
                                <button type="button" className="nitro-floorplan-editor__pill" onClick={() => setImportExportVisible(true)}>
                                    <span>{LocalizeText('floor.plan.editor.import.export')}</span>
                                </button>
                                <button type="button" className="nitro-floorplan-editor__pill nitro-floorplan-editor__pill--accent" onClick={saveFloorChanges}>
                                    <span>{LocalizeText('floor.plan.editor.save')}</span>
                                </button>
                            </div>
                        </div>
                    </NitroCardContentView>
                </NitroCardView>
            )}
            {importExportVisible && (
                <FloorplanImportExport
                    state={state}
                    dispatch={dispatch}
                    onClose={() => setImportExportVisible(false)}
                    onSaveFromText={(raw) => {
                        if (externalSession) {
                            externalSession.onSave(raw);
                            setImportExportVisible(false);
                            externalSession.onClose();
                            return;
                        }
                        sendSurfaceStyleIfChanged();
                        sendAmbientIfChanged();
                        SendMessageComposer(
                            new UpdateFloorPropertiesMessageComposer(
                                raw,
                                state.door.x,
                                state.door.y,
                                state.door.dir,
                                convertNumbersForSaving(state.thickness.wall),
                                convertNumbersForSaving(state.thickness.floor),
                                state.wallHeight - 1,
                                autoPickup
                            )
                        );
                    }}
                    onRevertText={() => originalRef.current?.tilemap ?? serializeTilemap(state.tiles)}
                />
            )}
        </>
    );
};
