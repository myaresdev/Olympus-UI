import {
    AddLinkEventTracker,
    BuildersToolRoomStyleComposer,
    BuildersToolRoomWalkTileComposer,
    BuildersToolStyleComposer,
    BuildersToolWalkTileComposer,
    CreateLinkEvent,
    DEFAULT_FURNI_STYLE,
    FurniStyleEvent,
    FurnitureFloorUpdateEvent,
    furniStyleMaskOf,
    GetRoomEngine,
    IFurniStyle,
    ILinkEventTracker,
    RemoveLinkEventTracker,
    RoomControllerLevel,
    RoomEngineEvent,
    RoomObjectCategory,
    RoomObjectVariable,
    UpdateFurniturePositionComposer
} from '@olympus/renderer';
import { FC, ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
    FaArrowDown,
    FaArrowLeft,
    FaArrowRight,
    FaArrowUp,
    FaArrowsAlt,
    FaCrosshairs,
    FaExpandArrowsAlt,
    FaEye,
    FaHashtag,
    FaLayerGroup,
    FaPalette,
    FaPencilAlt,
    FaRedo,
    FaThLarge,
    FaUndo,
    FaUser
} from 'react-icons/fa';
import buildersLogo from '../../assets/images/toolbar-2x/air/buildersclub.png';
import { AvatarInfoFurni, AvatarInfoUtilities, LocalizeText, localizeWithFallback, SendMessageComposer } from '../../api';
import {
    DraggableWindowPosition,
    LayoutRoomObjectImageView,
    NitroCardContentView,
    NitroCardHeaderView,
    NitroCardTabsItemView,
    NitroCardTabsView,
    NitroCardView
} from '../../common';
import { useHasPermission, useMessageEvent, useNitroEvent, useObjectSelectedEvent } from '../../hooks';

const MAX_HEIGHT = 40;
const HEIGHT_STEPS = [1, 0.1, 0.01];
const ALPHA_PRESETS = [25, 50, 75, 100];
const SCALE_MIN = 25;
const SCALE_MAX = 300;
const SCALE_PRESETS = [50, 75, 100, 150, 200];
const OFFSET_STEPS = [5, 10, 25];
const TINT_PRESETS: { id: string; label: string; value: number }[] = [
    { id: 'red', label: 'Rosso', value: 0xff4b4b },
    { id: 'orange', label: 'Arancio', value: 0xff9b2f },
    { id: 'yellow', label: 'Giallo', value: 0xffe14b },
    { id: 'green', label: 'Verde', value: 0x4bd66b },
    { id: 'cyan', label: 'Ciano', value: 0x4bd6e0 },
    { id: 'blue', label: 'Blu', value: 0x4b7bff },
    { id: 'purple', label: 'Viola', value: 0x9b5bff },
    { id: 'pink', label: 'Rosa', value: 0xff7bd6 },
    { id: 'grey', label: 'Grigio', value: 0x9a9a9a },
    { id: 'black', label: 'Nero', value: 0x2b2b2b }
];
const WALK_PRESETS = [0, 0.5, 1, 1.5, 2];

type BuildersTab = 'move' | 'height' | 'opacity' | 'scale' | 'offset' | 'tint' | 'walk';
type StyleScope = 'item' | 'room';

const STYLE_TABS: BuildersTab[] = ['opacity', 'scale', 'offset', 'tint'];
const SCOPED_TABS: BuildersTab[] = [...STYLE_TABS, 'walk'];
const scopeOptions = (tab: BuildersTab): { id: StyleScope; label: string }[] => [
    { id: 'item', label: tab === 'walk' ? bt('scope.tile', 'Solo questa casella') : bt('scope.item', 'Solo questo furni') },
    { id: 'room', label: bt('scope.room', 'Tutta la stanza') }
];
const scopeNote = (tab: BuildersTab) =>
    tab === 'walk' ? bt('scope.note.walk', 'La quota vale per ogni casella della stanza, porta esclusa.') : bt('scope.note.style', 'Ogni modifica vale per tutti i furni della stanza.');

const TABS: { id: BuildersTab; label: string; icon: ReactNode }[] = [
    { id: 'move', label: 'Sposta', icon: <FaArrowsAlt /> },
    { id: 'height', label: 'Altezza', icon: <FaLayerGroup /> },
    { id: 'opacity', label: 'Opacità', icon: <FaEye /> },
    { id: 'scale', label: 'Misura', icon: <FaExpandArrowsAlt /> },
    { id: 'offset', label: 'Casella', icon: <FaThLarge /> },
    { id: 'tint', label: 'Colore', icon: <FaPalette /> },
    { id: 'walk', label: 'Avatar', icon: <FaUser /> }
];

const clampAlpha = (value: number) => Math.round(Math.min(100, Math.max(0, Number.isNaN(value) ? 100 : value)));
const clampScale = (value: number) => Math.round(Math.min(SCALE_MAX, Math.max(SCALE_MIN, Number.isNaN(value) ? 100 : value)));
const clampOffset = (value: number) => Math.round(Math.min(99, Math.max(-99, Number.isNaN(value) ? 0 : value)));
const bt = (key: string, fallback: string) => localizeWithFallback(`builders.tool.${key}`, fallback);
const tintToHex = (tint: number) => (tint < 0 ? '#ffffff' : `#${tint.toString(16).padStart(6, '0')}`);
const hexToTint = (hex: string) => {
    const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());

    return match ? parseInt(match[1], 16) : -1;
};

/* Same pad for whole tiles (Sposta) and fractions of a tile (Casella): up/down follow X,
   left/right follow Y, which is how the isometric neighbours read on screen. */
const PAD_KEYS: { id: string; dx: number; dy: number; label: string; icon: ReactNode }[] = [
    { id: 'nw', dx: -1, dy: 1, label: 'Su-sinistra', icon: <FaArrowUp /> },
    { id: 'n', dx: -1, dy: 0, label: 'Su', icon: <FaArrowUp /> },
    { id: 'ne', dx: -1, dy: -1, label: 'Su-destra', icon: <FaArrowUp /> },
    { id: 'w', dx: 0, dy: 1, label: 'Sinistra', icon: <FaArrowLeft /> },
    { id: 'e', dx: 0, dy: -1, label: 'Destra', icon: <FaArrowRight /> },
    { id: 'sw', dx: 1, dy: 1, label: 'Giù-sinistra', icon: <FaArrowUp /> },
    { id: 's', dx: 1, dy: 0, label: 'Giù', icon: <FaArrowDown /> },
    { id: 'se', dx: 1, dy: -1, label: 'Giù-destra', icon: <FaArrowUp /> }
];

const padLabel = (key: (typeof PAD_KEYS)[number], step: number, unit: string) => {
    const parts: string[] = [];

    if (key.dx) parts.push(`X ${key.dx > 0 ? '+' : '-'}${step}${unit}`);
    if (key.dy) parts.push(`Y ${key.dy > 0 ? '+' : '-'}${step}${unit}`);

    return `${bt(`pad.${key.id}`, key.label)} (${parts.join(', ')})`;
};

const DirectionPad: FC<{ step: number; unit?: string; onMove: (dx: number, dy: number) => void }> = ({ step, unit = '', onMove }) => {
    const renderKey = (key: (typeof PAD_KEYS)[number]) => {
        const label = padLabel(key, step, unit);

        return (
            <button
                key={key.id}
                type="button"
                className={`nitro-builders-tool__key nitro-builders-tool__key--${key.id}`}
                aria-label={label}
                title={label}
                onClick={() => onMove(key.dx, key.dy)}
            >
                {key.icon}
            </button>
        );
    };

    return (
        <div className="nitro-builders-tool__dpad">
            {PAD_KEYS.slice(0, 4).map(renderKey)}
            <span className="nitro-builders-tool__dpad-center">
                <FaCrosshairs />
            </span>
            {PAD_KEYS.slice(4).map(renderKey)}
        </div>
    );
};

/* The server only sends styles for items that have one, so unset keys mean "default". */
const readStyle = (model: { getValue: <T>(key: string) => T }): IFurniStyle => ({
    alpha: model.getValue<number>(RoomObjectVariable.FURNITURE_CUSTOM_ALPHA) ?? DEFAULT_FURNI_STYLE.alpha,
    scale: model.getValue<number>(RoomObjectVariable.FURNITURE_CUSTOM_SCALE) ?? DEFAULT_FURNI_STYLE.scale,
    offsetX: model.getValue<number>(RoomObjectVariable.FURNITURE_CUSTOM_OFFSET_X) ?? DEFAULT_FURNI_STYLE.offsetX,
    offsetY: model.getValue<number>(RoomObjectVariable.FURNITURE_CUSTOM_OFFSET_Y) ?? DEFAULT_FURNI_STYLE.offsetY,
    tint: model.getValue<number>(RoomObjectVariable.FURNITURE_CUSTOM_TINT) ?? DEFAULT_FURNI_STYLE.tint
});

const clampHeight = (value: number) => parseFloat(Math.min(MAX_HEIGHT, Math.max(0, Number.isNaN(value) ? 0 : value)).toFixed(4));

/* Steps the direction to the next one the furniture allows, so a two-way sofa
   never lands on a diagonal the server would bounce. */
const nextAllowedDirection = (roomObject: { model: { getValue: <T>(key: string) => T }; getDirection: () => { x: number } }, clockwise: boolean) => {
    const allowed = roomObject.model.getValue<number[]>('furniture_allowed_directions') ?? [];
    const direction = roomObject.getDirection().x;

    if (!allowed.length) return direction;

    let index = allowed.indexOf(direction);

    if (index < 0) {
        index = allowed.findIndex((candidate) => direction <= candidate);
        if (index < 0) index = 0;
    }

    index = (index + (clockwise ? 1 : allowed.length - 1)) % allowed.length;

    return allowed[index];
};

export const BuildersToolView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [furni, setFurni] = useState<AvatarInfoFurni>(null);
    const [location, setLocation] = useState<{ x: number; y: number; z: number }>(null);
    const [spriteId, setSpriteId] = useState<number>(null);
    const [heightDraft, setHeightDraft] = useState('');
    const [tab, setTab] = useState<BuildersTab>('move');
    const [style, setStyle] = useState<IFurniStyle>(DEFAULT_FURNI_STYLE);
    const [alphaDraft, setAlphaDraft] = useState(DEFAULT_FURNI_STYLE.alpha);
    const [scaleDraft, setScaleDraft] = useState(DEFAULT_FURNI_STYLE.scale);
    const [tintDraft, setTintDraft] = useState(tintToHex(DEFAULT_FURNI_STYLE.tint));
    const [offsetStep, setOffsetStep] = useState(OFFSET_STEPS[1]);
    const [styleScope, setStyleScope] = useState<StyleScope>('item');
    const [walkDraft, setWalkDraft] = useState('0');
    const canEditFurni = useHasPermission('acc_anyroomowner');

    const readLocation = useCallback((info: AvatarInfoFurni) => {
        const roomObject = info && GetRoomEngine().getRoomObject(GetRoomEngine().activeRoomId, info.id, info.category);
        const point = roomObject?.getLocation();

        setSpriteId(roomObject?.model?.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID) ?? null);

        const currentStyle = roomObject?.model ? readStyle(roomObject.model) : DEFAULT_FURNI_STYLE;

        setStyle(currentStyle);
        setAlphaDraft(currentStyle.alpha);
        setScaleDraft(currentStyle.scale);
        setTintDraft(tintToHex(currentStyle.tint));

        if (!point) {
            setLocation(null);
            setHeightDraft('');
            return;
        }

        setLocation({ x: point.x, y: point.y, z: point.z });
        setHeightDraft(clampHeight(point.z).toString());

        const tileHeight = GetRoomEngine().getFurnitureStackingHeightMap?.(GetRoomEngine().activeRoomId)?.getTileHeight(point.x, point.y);

        setWalkDraft(clampHeight(Number.isFinite(tileHeight) ? tileHeight : 0).toString());
    }, []);

    const select = useCallback(
        (objectId: number, category: number) => {
            if (category !== RoomObjectCategory.FLOOR && category !== RoomObjectCategory.WALL) return;

            const info = AvatarInfoUtilities.getFurniInfo(objectId, category);

            setFurni(info);
            readLocation(info);
        },
        [readLocation]
    );

    useObjectSelectedEvent((event) => select(event.id, event.category));

    useMessageEvent<FurnitureFloorUpdateEvent>(FurnitureFloorUpdateEvent, (event) => {
        const item = event.getParser().item;

        if (!furni || item.itemId !== furni.id) return;

        setLocation({ x: item.x, y: item.y, z: item.z });
        setHeightDraft(clampHeight(item.z).toString());
    });

    useMessageEvent<FurniStyleEvent>(FurniStyleEvent, (event) => {
        if (!furni) return;

        const incoming = event.getParser().styles.find((entry) => entry.itemId === furni.id);

        if (!incoming) return;

        const next = { ...DEFAULT_FURNI_STYLE, ...incoming };

        setStyle(next);
        setAlphaDraft(next.alpha);
        setScaleDraft(next.scale);
        setTintDraft(tintToHex(next.tint));
    });

    useNitroEvent<RoomEngineEvent>([RoomEngineEvent.DISPOSED], () => {
        setFurni(null);
        setLocation(null);
        setSpriteId(null);
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prevValue) => !prevValue);
                        return;
                }
            },
            eventUrlPrefix: 'builders-tool/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    /* Opening on an already selected furni picks it up without another click. */
    useEffect(() => {
        if (!isVisible || furni) return;

        const selected = GetRoomEngine().getSelectedRoomObjectData(GetRoomEngine().activeRoomId);

        if (selected) select(selected.id, selected.category);
    }, [isVisible, furni, select]);

    const canBuild = useMemo(
        () => !!furni && (furni.roomControllerLevel >= RoomControllerLevel.GUEST || furni.isOwner || furni.isRoomOwner || furni.isAnyRoomController),
        [furni]
    );

    const sendUpdate = useCallback(
        (deltaX: number, deltaY: number, newZ: number, rotate: number) => {
            if (!furni) return;

            const roomObject = GetRoomEngine().getRoomObject(GetRoomEngine().activeRoomId, furni.id, furni.category);

            if (!roomObject) return;

            const point = roomObject.getLocation();
            const direction = rotate !== 0 ? nextAllowedDirection(roomObject, rotate > 0) : roomObject.getDirection().x;

            SendMessageComposer(new UpdateFurniturePositionComposer(furni.id, point.x + deltaX, point.y + deltaY, Math.round(newZ * 10000), direction / 45));
        },
        [furni]
    );

    const currentHeight = location ? clampHeight(location.z) : 0;
    // One tile per press along the grid; up/down follow X, left/right follow Y, which is how
    // the isometric neighbours read on screen. Corner keys combine the two.
    const move = (deltaX: number, deltaY: number) => sendUpdate(deltaX, deltaY, currentHeight, 0);
    const rotate = (clockwise: boolean) => sendUpdate(0, 0, currentHeight, clockwise ? 1 : -1);
    const setHeight = (value: number) => {
        const next = clampHeight(value);

        setHeightDraft(next.toString());
        sendUpdate(0, 0, next, 0);
    };

    const sendStyle = (changes: Partial<IFurniStyle>) => {
        if (!furni) return;

        const next = { ...style, ...changes };

        setStyle(next);
        setAlphaDraft(next.alpha);
        setScaleDraft(next.scale);
        setTintDraft(tintToHex(next.tint));

        if (styleScope === 'room') {
            SendMessageComposer(new BuildersToolRoomStyleComposer(furniStyleMaskOf(changes), next));
        } else {
            SendMessageComposer(new BuildersToolStyleComposer(furni.id, next));
        }
    };

    const setAlpha = (value: number) => sendStyle({ alpha: clampAlpha(value) });
    const setScale = (value: number) => sendStyle({ scale: clampScale(value) });
    const nudgeOffset = (dx: number, dy: number) =>
        sendStyle({ offsetX: clampOffset(style.offsetX + dx * offsetStep), offsetY: clampOffset(style.offsetY + dy * offsetStep) });
    const setTint = (tint: number) => sendStyle({ tint });

    /* Negative removes the walk tile: the avatar goes back to standing on whatever is there. */
    const setWalkHeight = (value: number) => {
        if (!location) return;

        const next = value < 0 ? -1 : clampHeight(value);

        if (styleScope === 'room') {
            setWalkDraft(next < 0 ? '0' : next.toString());
            SendMessageComposer(new BuildersToolRoomWalkTileComposer(next));
            return;
        }

        if (next >= 0) setWalkDraft(next.toString());
        SendMessageComposer(new BuildersToolWalkTileComposer(location.x, location.y, next));
    };

    const openFurniEditor = () => {
        if (!furni) return;

        CreateLinkEvent('furni-editor/show');

        if (spriteId) window.dispatchEvent(new CustomEvent('furni-editor:open', { detail: { spriteId } }));
    };

    if (!isVisible) return null;

    const roomId = GetRoomEngine().activeRoomId;
    const isFloorItem = !!furni && !furni.isWallItem;

    return (
        <NitroCardView className="nitro-builders-tool min-w-0" isResizable={false} uniqueKey="builders-tool" windowPosition={DraggableWindowPosition.TOP_LEFT}>
            <NitroCardHeaderView headerText="" onCloseClick={() => setIsVisible(false)}>
                <div className="nitro-builders-tool__brand">
                    <div className="nitro-builders-tool__brand-icon">
                        <img alt="" draggable={false} src={buildersLogo} />
                    </div>
                    <div className="nitro-builders-tool__brand-copy">
                        <span className="nitro-builders-tool__brand-title">Builders Tool</span>
                        <span className="nitro-builders-tool__brand-subtitle">
                            {furni ? furni.name : localizeWithFallback('builders.tool.no.selection', 'Seleziona un furni nella stanza')}
                        </span>
                    </div>
                </div>
            </NitroCardHeaderView>
            <NitroCardContentView className="nitro-builders-tool__content" overflow="auto">
                {!furni && (
                    <p className="nitro-builders-tool__hint">
                        {localizeWithFallback('builders.tool.hint', 'Clicca un furni nella stanza: qui trovi posizione, rotazione e altezza.')}
                    </p>
                )}
                {furni && (
                    <>
                        <div className="nitro-builders-tool__hero">
                            <div className="nitro-builders-tool__stage">
                                <LayoutRoomObjectImageView
                                    category={furni.category}
                                    objectId={furni.id}
                                    roomId={roomId}
                                    style={{
                                        maxWidth: 72,
                                        maxHeight: 72,
                                        backgroundSize: 'contain',
                                        backgroundPosition: 'center',
                                        backgroundRepeat: 'no-repeat'
                                    }}
                                />
                            </div>
                            <div className="nitro-builders-tool__hero-copy">
                                <span className="nitro-builders-tool__name" title={furni.name}>
                                    {furni.name}
                                </span>
                                {location && (
                                    <span className="nitro-builders-tool__coords">
                                        <FaCrosshairs /> X {location.x} · Y {location.y} · H {currentHeight}
                                    </span>
                                )}
                                {furni.isAnyRoomController && (
                                    <span className="nitro-builders-tool__coords nitro-builders-tool__ident">
                                        <FaHashtag /> ID {furni.id} · Sprite {spriteId ?? '?'}
                                    </span>
                                )}
                                {!canBuild && (
                                    <span className="nitro-builders-tool__note">
                                        {localizeWithFallback('builders.tool.rights.needed', 'Servono i diritti della stanza')}
                                    </span>
                                )}
                                {canBuild && !isFloorItem && (
                                    <span className="nitro-builders-tool__note">
                                        {localizeWithFallback('builders.tool.wall.item', 'Gli oggetti a parete si spostano dal menu del furni.')}
                                    </span>
                                )}
                            </div>
                        </div>
                        {canBuild && isFloorItem && (
                            <NitroCardTabsView classNames={['nitro-builders-tool__tabs']}>
                                {TABS.map((entry) => (
                                    <NitroCardTabsItemView
                                        key={entry.id}
                                        classNames={['nitro-builders-tool__tab']}
                                        isActive={tab === entry.id}
                                        title={bt(`tab.${entry.id}`, entry.label)}
                                        onClick={() => setTab(entry.id)}
                                    >
                                        <span className="nitro-builders-tool__tab-icon">{entry.icon}</span>
                                        <span className="nitro-builders-tool__tab-label">{bt(`tab.${entry.id}`, entry.label)}</span>
                                    </NitroCardTabsItemView>
                                ))}
                            </NitroCardTabsView>
                        )}
                        {canBuild && isFloorItem && (
                            <div className="nitro-builders-tool__panel">
                                {SCOPED_TABS.includes(tab) && (
                                    <div aria-label={bt('scope.aria', 'Ambito')} className="nitro-builders-tool__scope" role="radiogroup">
                                        {scopeOptions(tab).map((entry) => (
                                            <button
                                                key={entry.id}
                                                type="button"
                                                aria-checked={styleScope === entry.id}
                                                className={`nitro-builders-tool__scope-option${styleScope === entry.id ? ' nitro-builders-tool__scope-option--active' : ''}`}
                                                role="radio"
                                                onClick={() => setStyleScope(entry.id)}
                                            >
                                                {entry.label}
                                            </button>
                                        ))}
                                        {styleScope === 'room' && <span className="nitro-builders-tool__note">{scopeNote(tab)}</span>}
                                    </div>
                                )}
                                {canBuild && isFloorItem && tab === 'move' && (
                                    <div className="nitro-builders-tool__groups">
                                        <section className="nitro-builders-tool__group">
                                            <span className="nitro-builders-tool__group-title">{LocalizeText('group.edit.badge.position')}</span>
                                            <DirectionPad step={1} onMove={move} />
                                        </section>
                                        <section className="nitro-builders-tool__group">
                                            <span className="nitro-builders-tool__group-title">{LocalizeText('infostand.button.rotate')}</span>
                                            <div className="nitro-builders-tool__row">
                                                <button
                                                    type="button"
                                                    className="nitro-builders-tool__key nitro-builders-tool__key--round"
                                                    aria-label={bt('rotate.left', 'Rotate left')}
                                                    onClick={() => rotate(false)}
                                                >
                                                    <FaUndo />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="nitro-builders-tool__key nitro-builders-tool__key--round"
                                                    aria-label={bt('rotate.right', 'Rotate right')}
                                                    onClick={() => rotate(true)}
                                                >
                                                    <FaRedo />
                                                </button>
                                            </div>
                                        </section>
                                    </div>
                                )}
                                {canBuild && isFloorItem && tab === 'height' && (
                                    <div className="nitro-builders-tool__groups">
                                        <section className="nitro-builders-tool__group nitro-builders-tool__group--wide">
                                            <span className="nitro-builders-tool__group-title">{LocalizeText('stack.magic.tile.height.label')}</span>
                                            <div className="nitro-builders-tool__height">
                                                <input
                                                    className="nitro-builders-tool__height-input"
                                                    max={MAX_HEIGHT}
                                                    min={0}
                                                    spellCheck={false}
                                                    step={0.01}
                                                    type="number"
                                                    value={heightDraft}
                                                    onBlur={(event) => setHeight(parseFloat(event.target.value))}
                                                    onChange={(event) => setHeightDraft(event.target.value)}
                                                    onKeyDown={(event) => event.key === 'Enter' && setHeight(parseFloat(heightDraft))}
                                                />
                                                {HEIGHT_STEPS.map((step) => (
                                                    <div key={step} className="nitro-builders-tool__stepper">
                                                        <button
                                                            type="button"
                                                            className="nitro-builders-tool__key nitro-builders-tool__key--small"
                                                            aria-label={`+${step}`}
                                                            onClick={() => setHeight(currentHeight + step)}
                                                        >
                                                            <FaArrowUp />
                                                        </button>
                                                        <span className="nitro-builders-tool__step">{step}</span>
                                                        <button
                                                            type="button"
                                                            className="nitro-builders-tool__key nitro-builders-tool__key--small"
                                                            aria-label={`-${step}`}
                                                            onClick={() => setHeight(currentHeight - step)}
                                                        >
                                                            <FaArrowDown />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </section>
                                    </div>
                                )}
                                {canBuild && isFloorItem && tab === 'opacity' && (
                                    <div className="nitro-builders-tool__groups">
                                        <section className="nitro-builders-tool__group nitro-builders-tool__group--wide nitro-builders-tool__group--start">
                                            <span className="nitro-builders-tool__group-title">{bt('opacity.title', 'Opacità furni')}</span>
                                            <div className="nitro-builders-tool__slider-row">
                                                <input
                                                    aria-label={bt('opacity.aria', 'Opacità')}
                                                    className="nitro-builders-tool__slider"
                                                    max={100}
                                                    min={0}
                                                    step={1}
                                                    type="range"
                                                    value={alphaDraft}
                                                    onChange={(event) => setAlphaDraft(clampAlpha(parseInt(event.target.value, 10)))}
                                                    onKeyUp={() => alphaDraft !== style.alpha && setAlpha(alphaDraft)}
                                                    onPointerUp={() => alphaDraft !== style.alpha && setAlpha(alphaDraft)}
                                                />
                                                <span className="nitro-builders-tool__value">{alphaDraft}%</span>
                                            </div>
                                            <div className="nitro-builders-tool__presets">
                                                {ALPHA_PRESETS.map((preset) => (
                                                    <button
                                                        key={preset}
                                                        type="button"
                                                        className={`nitro-builders-tool__chip${style.alpha === preset ? ' nitro-builders-tool__chip--active' : ''}`}
                                                        onClick={() => setAlpha(preset)}
                                                    >
                                                        {preset}%
                                                    </button>
                                                ))}
                                            </div>
                                            <span className="nitro-builders-tool__note">{bt('opacity.note', 'Solo grafica: il furni resta cliccabile e occupa la sua casella.')}</span>
                                            <div className="nitro-builders-tool__actions">
                                                <button type="button" className="nitro-builders-tool__pill" onClick={() => setAlpha(alphaDraft)}>
                                                    {bt('apply', 'Applica')}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="nitro-builders-tool__pill nitro-builders-tool__pill--ghost"
                                                    onClick={() => setAlpha(100)}
                                                >
                                                    {bt('reset', 'Reset')}
                                                </button>
                                            </div>
                                        </section>
                                    </div>
                                )}
                                {canBuild && isFloorItem && tab === 'scale' && (
                                    <div className="nitro-builders-tool__groups">
                                        <section className="nitro-builders-tool__group nitro-builders-tool__group--wide nitro-builders-tool__group--start">
                                            <span className="nitro-builders-tool__group-title">{bt('scale.title', 'Misura del furni')}</span>
                                            <div className="nitro-builders-tool__slider-row">
                                                <input
                                                    aria-label={bt('scale.aria', 'Misura')}
                                                    className="nitro-builders-tool__slider"
                                                    max={SCALE_MAX}
                                                    min={SCALE_MIN}
                                                    step={5}
                                                    type="range"
                                                    value={scaleDraft}
                                                    onChange={(event) => setScaleDraft(clampScale(parseInt(event.target.value, 10)))}
                                                    onKeyUp={() => scaleDraft !== style.scale && setScale(scaleDraft)}
                                                    onPointerUp={() => scaleDraft !== style.scale && setScale(scaleDraft)}
                                                />
                                                <span className="nitro-builders-tool__value">{scaleDraft}%</span>
                                            </div>
                                            <div className="nitro-builders-tool__presets">
                                                {SCALE_PRESETS.map((preset) => (
                                                    <button
                                                        key={preset}
                                                        type="button"
                                                        className={`nitro-builders-tool__chip${style.scale === preset ? ' nitro-builders-tool__chip--active' : ''}`}
                                                        onClick={() => setScale(preset)}
                                                    >
                                                        {preset}%
                                                    </button>
                                                ))}
                                            </div>
                                            <span className="nitro-builders-tool__note">
                                                {bt('scale.note', "Solo grafica: il furni scala dal centro della casella, l'ingombro non cambia.")}
                                            </span>
                                            <div className="nitro-builders-tool__actions">
                                                <button type="button" className="nitro-builders-tool__pill" onClick={() => setScale(scaleDraft)}>
                                                    {bt('apply', 'Applica')}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="nitro-builders-tool__pill nitro-builders-tool__pill--ghost"
                                                    onClick={() => setScale(100)}
                                                >
                                                    {bt('reset', 'Reset')}
                                                </button>
                                            </div>
                                        </section>
                                    </div>
                                )}
                                {canBuild && isFloorItem && tab === 'offset' && (
                                    <div className="nitro-builders-tool__groups">
                                        <section className="nitro-builders-tool__group">
                                            <span className="nitro-builders-tool__group-title">{bt('offset.title', 'Posizione nella casella')}</span>
                                            <DirectionPad step={offsetStep} unit="%" onMove={nudgeOffset} />
                                        </section>
                                        <section className="nitro-builders-tool__group nitro-builders-tool__group--start">
                                            <span className="nitro-builders-tool__group-title">{bt('offset.step', 'Passo')}</span>
                                            <div className="nitro-builders-tool__presets">
                                                {OFFSET_STEPS.map((step) => (
                                                    <button
                                                        key={step}
                                                        type="button"
                                                        className={`nitro-builders-tool__chip${offsetStep === step ? ' nitro-builders-tool__chip--active' : ''}`}
                                                        onClick={() => setOffsetStep(step)}
                                                    >
                                                        {step}%
                                                    </button>
                                                ))}
                                            </div>
                                            <span className="nitro-builders-tool__coords nitro-builders-tool__offset-readout">
                                                X {style.offsetX > 0 ? '+' : ''}
                                                {style.offsetX}% · Y {style.offsetY > 0 ? '+' : ''}
                                                {style.offsetY}%
                                            </span>
                                            <span className="nitro-builders-tool__note">
                                                {bt('offset.note', "Solo grafica: sposta il disegno dentro la casella, il furni resta dov'è.")}
                                            </span>
                                            <div className="nitro-builders-tool__actions">
                                                <button
                                                    type="button"
                                                    className="nitro-builders-tool__pill nitro-builders-tool__pill--ghost"
                                                    onClick={() => sendStyle({ offsetX: 0, offsetY: 0 })}
                                                >
                                                    {bt('reset', 'Reset')}
                                                </button>
                                            </div>
                                        </section>
                                    </div>
                                )}
                                {canBuild && isFloorItem && tab === 'tint' && (
                                    <div className="nitro-builders-tool__groups">
                                        <section className="nitro-builders-tool__group nitro-builders-tool__group--wide nitro-builders-tool__group--start">
                                            <span className="nitro-builders-tool__group-title">{bt('tint.title', 'Colore del furni')}</span>
                                            <div className="nitro-builders-tool__slider-row">
                                                <input
                                                    aria-label={bt('tint.aria', 'Colore')}
                                                    className="nitro-builders-tool__color"
                                                    type="color"
                                                    value={tintDraft}
                                                    onChange={(event) => setTintDraft(event.target.value)}
                                                />
                                                <input
                                                    aria-label={bt('tint.hex.aria', 'Colore esadecimale')}
                                                    className="nitro-builders-tool__height-input nitro-builders-tool__hex-input"
                                                    maxLength={7}
                                                    spellCheck={false}
                                                    type="text"
                                                    value={tintDraft}
                                                    onChange={(event) => setTintDraft(event.target.value)}
                                                    onKeyDown={(event) => event.key === 'Enter' && hexToTint(tintDraft) >= 0 && setTint(hexToTint(tintDraft))}
                                                />
                                                <span className="nitro-builders-tool__value">{style.tint < 0 ? bt('tint.value.none', 'Nessuno') : tintToHex(style.tint)}</span>
                                            </div>
                                            <div className="nitro-builders-tool__presets">
                                                {TINT_PRESETS.map((preset) => (
                                                    <button
                                                        key={preset.value}
                                                        type="button"
                                                        aria-label={bt(`tint.${preset.id}`, preset.label)}
                                                        title={bt(`tint.${preset.id}`, preset.label)}
                                                        className={`nitro-builders-tool__swatch${style.tint === preset.value ? ' nitro-builders-tool__swatch--active' : ''}`}
                                                        style={{ background: tintToHex(preset.value) }}
                                                        onClick={() => setTint(preset.value)}
                                                    />
                                                ))}
                                            </div>
                                            <span className="nitro-builders-tool__note">
                                                {bt('tint.note', "Solo grafica: il colore si moltiplica sul disegno, il bianco lascia il furni com'è.")}
                                            </span>
                                            <div className="nitro-builders-tool__actions">
                                                <button
                                                    type="button"
                                                    className="nitro-builders-tool__pill"
                                                    disabled={hexToTint(tintDraft) < 0}
                                                    onClick={() => setTint(hexToTint(tintDraft))}
                                                >
                                                    {bt('apply', 'Applica')}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="nitro-builders-tool__pill nitro-builders-tool__pill--ghost"
                                                    onClick={() => setTint(-1)}
                                                >
                                                    {bt('tint.none', "Nessun colore")}
                                                </button>
                                            </div>
                                        </section>
                                    </div>
                                )}
                                {canBuild && isFloorItem && tab === 'walk' && (
                                    <div className="nitro-builders-tool__groups">
                                        <section className="nitro-builders-tool__group nitro-builders-tool__group--wide nitro-builders-tool__group--start">
                                            <span className="nitro-builders-tool__group-title">{bt('walk.title', 'Altezza Avatar sulla casella')}</span>
                                            <div className="nitro-builders-tool__slider-row">
                                                <input
                                                    aria-label={bt('walk.aria', 'Altezza Avatar')}
                                                    className="nitro-builders-tool__height-input"
                                                    max={MAX_HEIGHT}
                                                    min={0}
                                                    spellCheck={false}
                                                    step={0.01}
                                                    type="number"
                                                    value={walkDraft}
                                                    onChange={(event) => setWalkDraft(event.target.value)}
                                                    onKeyDown={(event) => event.key === 'Enter' && setWalkHeight(parseFloat(walkDraft))}
                                                />
                                                {location && (
                                                    <span className="nitro-builders-tool__value">
                                                        {styleScope === 'room' ? bt('scope.room', 'Tutta la stanza') : bt('scope.tile.at', 'Casella %x%,%y%').replace('%x%', String(location.x)).replace('%y%', String(location.y))}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="nitro-builders-tool__presets">
                                                {WALK_PRESETS.map((preset) => (
                                                    <button
                                                        key={preset}
                                                        type="button"
                                                        className="nitro-builders-tool__chip"
                                                        onClick={() => setWalkHeight(preset)}
                                                    >
                                                        {preset}
                                                    </button>
                                                ))}
                                            </div>
                                            <span className="nitro-builders-tool__note">
                                                {bt('walk.note', "L'avatar cammina su questa casella a questa quota: alza il furni con «Altezza» e lo passa sotto.")}
                                            </span>
                                            <div className="nitro-builders-tool__actions">
                                                <button
                                                    type="button"
                                                    className="nitro-builders-tool__pill"
                                                    onClick={() => setWalkHeight(parseFloat(walkDraft))}
                                                >
                                                    {bt('walk.set', 'Imposta')}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="nitro-builders-tool__pill nitro-builders-tool__pill--ghost"
                                                    onClick={() => setWalkHeight(-1)}
                                                >
                                                    {bt('walk.remove', "Elimina Altezza Avatar")}
                                                </button>
                                            </div>
                                        </section>
                                    </div>
                                )}
                            </div>
                        )}
                        {canEditFurni && (
                            <button type="button" className="nitro-builders-tool__pill" onClick={openFurniEditor}>
                                <FaPencilAlt /> {bt('edit.furni', 'Edit Furni')}
                            </button>
                        )}
                    </>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};
