import type { IRoomAmbient, IRoomAmbientGrade } from '@olympus/renderer';
import { CSSProperties, Dispatch, FC, useEffect, useState } from 'react';
import { FaPlus, FaTrash } from 'react-icons/fa';
import {
    DAY_NIGHT_KEYFRAMES,
    DispatchUiEvent,
    formatAmbientMinute,
    NEUTRAL_ROOM_GRADE,
    parseAmbientMinute,
    resolveRoomAmbient,
    ROOM_AMBIENT_DAY_MINUTES,
    ROOM_AMBIENT_FIXED,
    ROOM_AMBIENT_LIMITS,
    ROOM_AMBIENT_MAX_KEYFRAMES,
    ROOM_AMBIENT_NEUTRAL_COLOR,
    ROOM_AMBIENT_SCHEDULE,
    roomAmbientKeyframeAt,
    roomGradeToCss,
    RoomWidgetUpdateAmbientPreviewEvent
} from '../../../api';
import { useHotelMinuteOfDay } from '../../../hooks/rooms/useHotelMinuteOfDay';
import { SURFACE_TINT_NONE } from '../state/constants';
import { FloorplanAction } from '../state/types';
import { FloorplanTintField } from './FloorplanTintField';
import { floorplanText as text } from './floorplanText';

type Props = {
    ambient: IRoomAmbient;
    dispatch: Dispatch<FloorplanAction>;
};

const SCRUB_STEP = 5;
const FREE_SLOT_STEP = 30;

// The day as a strip: what white turns into at midnight, at each keyframe, at midnight again.
const dayGradient = (ambient: IRoomAmbient): string => {
    const minutes = [0, ...ambient.keyframes.map((keyframe) => keyframe.minute), ROOM_AMBIENT_DAY_MINUTES];
    const stops = minutes.map((minute) => `${roomGradeToCss(resolveRoomAmbient(ambient, minute))} ${((minute / ROOM_AMBIENT_DAY_MINUTES) * 100).toFixed(2)}%`);

    return `linear-gradient(to right, ${stops.join(', ')})`;
};

export const FloorplanAmbientCard: FC<Props> = ({ ambient, dispatch }) => {
    const [selectedMinute, setSelectedMinute] = useState<number>(null);
    const [pinnedMinute, setPinnedMinute] = useState<number>(null);
    const scheduled = ambient.enabled && ambient.mode === ROOM_AMBIENT_SCHEDULE;
    const hotelMinute = useHotelMinuteOfDay(scheduled && pinnedMinute === null);
    const shownMinute = pinnedMinute ?? Math.floor(hotelMinute);
    const selected = scheduled ? (ambient.keyframes.find((keyframe) => keyframe.minute === selectedMinute) ?? roomAmbientKeyframeAt(ambient.keyframes, shownMinute)) : null;
    const grade: IRoomAmbientGrade = selected ?? ambient.fixed;

    // The room shows the unsaved ambient while the card is up; a pinned minute stops the cycle there.
    useEffect(() => {
        DispatchUiEvent(new RoomWidgetUpdateAmbientPreviewEvent(RoomWidgetUpdateAmbientPreviewEvent.PREVIEW, ambient, scheduled ? pinnedMinute : null));
    }, [ambient, scheduled, pinnedMinute]);

    useEffect(() => () => {
        DispatchUiEvent(new RoomWidgetUpdateAmbientPreviewEvent(RoomWidgetUpdateAmbientPreviewEvent.CLEAR_PREVIEW));
    }, []);

    const update = (next: Partial<IRoomAmbient>) => dispatch({ type: 'SET_AMBIENT', ambient: { ...ambient, ...next }, source: 'local' });

    const selectKeyframe = (minute: number) => {
        setSelectedMinute(minute);
        setPinnedMinute(minute);
    };

    const followTime = (minute: number) => {
        setSelectedMinute(null);
        setPinnedMinute(minute);
    };

    const setMode = (mode: number) => update(mode === ROOM_AMBIENT_SCHEDULE && !ambient.keyframes.length ? { mode, keyframes: DAY_NIGHT_KEYFRAMES } : { mode });

    const setGrade = (change: Partial<IRoomAmbientGrade>) => {
        if (!selected) {
            update({ fixed: { ...ambient.fixed, ...change } });
            return;
        }

        update({ keyframes: ambient.keyframes.map((keyframe) => (keyframe === selected ? { ...keyframe, ...change } : keyframe)) });
        // Editing a keyframe shows the room at that keyframe, not at the current blend.
        selectKeyframe(selected.minute);
    };

    const setTime = (value: string) => {
        const minute = parseAmbientMinute(value);

        if (minute < 0 || ambient.keyframes.some((keyframe) => keyframe !== selected && keyframe.minute === minute)) return;

        update({ keyframes: ambient.keyframes.map((keyframe) => (keyframe === selected ? { ...keyframe, minute } : keyframe)) });
        selectKeyframe(minute);
    };

    const addKeyframe = () => {
        let minute = shownMinute - (shownMinute % SCRUB_STEP);

        while (ambient.keyframes.some((keyframe) => keyframe.minute === minute)) minute = (minute + FREE_SLOT_STEP) % ROOM_AMBIENT_DAY_MINUTES;

        const blend = resolveRoomAmbient(ambient, minute);

        update({
            keyframes: [
                ...ambient.keyframes,
                { minute, color: blend.color, brightness: Math.round(blend.brightness), saturation: Math.round(blend.saturation), contrast: Math.round(blend.contrast) }
            ]
        });
        selectKeyframe(minute);
    };

    const removeKeyframe = () => {
        update({ keyframes: ambient.keyframes.filter((keyframe) => keyframe !== selected) });
        setSelectedMinute(null);
    };

    const applyPreset = () => {
        update({ keyframes: DAY_NIGHT_KEYFRAMES });
        setSelectedMinute(null);
    };

    const lightChanged = grade.color !== ROOM_AMBIENT_NEUTRAL_COLOR || grade.brightness !== NEUTRAL_ROOM_GRADE.brightness;

    const title = text('ambient', 'Ambiente');
    const modeLabel = text('ambient.mode', 'Modalità');

    return (
        <section className="nitro-floorplan-editor__card nitro-floorplan-editor__card--ambient">
            <div className="nitro-floorplan-editor__card-head">
                <span className="nitro-floorplan-editor__card-title">{title}</span>
                <button
                    type="button"
                    role="switch"
                    data-testid="ambient-enabled"
                    aria-checked={ambient.enabled}
                    aria-label={title}
                    className={`nitro-floorplan-editor__switch${ambient.enabled ? ' is-on' : ''}`}
                    onClick={() => update({ enabled: !ambient.enabled })}
                />
            </div>
            {ambient.enabled && (
                <>
                    <div className="nitro-floorplan-editor__segments nitro-floorplan-editor__segments--fill" role="group" aria-label={modeLabel}>
                        <button
                            type="button"
                            data-testid="ambient-mode-fixed"
                            aria-pressed={!scheduled}
                            className={`nitro-floorplan-editor__segment${scheduled ? '' : ' is-active'}`}
                            onClick={() => setMode(ROOM_AMBIENT_FIXED)}
                        >
                            {text('ambient.mode.fixed', 'Fisso')}
                        </button>
                        <button
                            type="button"
                            data-testid="ambient-mode-schedule"
                            aria-pressed={scheduled}
                            className={`nitro-floorplan-editor__segment${scheduled ? ' is-active' : ''}`}
                            onClick={() => setMode(ROOM_AMBIENT_SCHEDULE)}
                        >
                            {text('ambient.mode.schedule', 'Ciclo orario')}
                        </button>
                    </div>
                    {scheduled && selected && (
                        <>
                            <div className="nitro-floorplan-editor__daybar" style={{ '--floorplan-daybar': dayGradient(ambient) } as CSSProperties}>
                                <input
                                    type="range"
                                    min={0}
                                    max={ROOM_AMBIENT_DAY_MINUTES - 1}
                                    step={SCRUB_STEP}
                                    value={shownMinute}
                                    data-testid="ambient-scrub"
                                    aria-label={text('ambient.scrub', 'Prova un orario')}
                                    className="nitro-floorplan-editor__daybar-input"
                                    onChange={(e) => followTime(e.target.valueAsNumber)}
                                />
                            </div>
                            <div className="nitro-floorplan-editor__daybar-foot">
                                <span className="nitro-floorplan-editor__value nitro-floorplan-editor__value--tint" data-testid="ambient-shown-time">
                                    {formatAmbientMinute(shownMinute)}
                                </span>
                                {pinnedMinute !== null && (
                                    <button type="button" data-testid="ambient-scrub-reset" className="nitro-floorplan-editor__link" onClick={() => followTime(null)}>
                                        {text('ambient.now', 'Ora attuale')}
                                    </button>
                                )}
                            </div>
                            <div className="nitro-floorplan-editor__stops">
                                {ambient.keyframes.map((keyframe) => (
                                    <button
                                        key={keyframe.minute}
                                        type="button"
                                        data-testid={`ambient-keyframe-${keyframe.minute}`}
                                        aria-pressed={keyframe === selected}
                                        className={`nitro-floorplan-editor__stop${keyframe === selected ? ' is-active' : ''}`}
                                        style={{ '--floorplan-swatch': roomGradeToCss(keyframe) } as CSSProperties}
                                        onClick={() => selectKeyframe(keyframe.minute)}
                                    >
                                        <span className="nitro-floorplan-editor__stop-dot" />
                                        {formatAmbientMinute(keyframe.minute)}
                                    </button>
                                ))}
                                {ambient.keyframes.length < ROOM_AMBIENT_MAX_KEYFRAMES && (
                                    <button
                                        type="button"
                                        data-testid="ambient-keyframe-add"
                                        className="nitro-floorplan-editor__stop nitro-floorplan-editor__stop--add"
                                        title={text('ambient.keyframe.add', 'Aggiungi orario')}
                                        aria-label={text('ambient.keyframe.add', 'Aggiungi orario')}
                                        onClick={addKeyframe}
                                    >
                                        <FaPlus />
                                    </button>
                                )}
                            </div>
                            <div className="nitro-floorplan-editor__field">
                                <span className="nitro-floorplan-editor__label">{text('ambient.time', 'Orario')}</span>
                                <div className="nitro-floorplan-editor__tint">
                                    <input
                                        type="time"
                                        value={formatAmbientMinute(selected.minute)}
                                        data-testid="ambient-keyframe-time"
                                        aria-label={text('ambient.time', 'Orario')}
                                        className="nitro-floorplan-editor__time"
                                        onChange={(e) => setTime(e.target.value)}
                                    />
                                    {ambient.keyframes.length > 1 && (
                                        <button
                                            type="button"
                                            data-testid="ambient-keyframe-remove"
                                            className="nitro-floorplan-editor__stepper-button"
                                            title={text('ambient.keyframe.remove', 'Rimuovi orario')}
                                            aria-label={text('ambient.keyframe.remove', 'Rimuovi orario')}
                                            onClick={removeKeyframe}
                                        >
                                            <FaTrash />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                    <FloorplanTintField
                        tint={grade.color === ROOM_AMBIENT_NEUTRAL_COLOR ? SURFACE_TINT_NONE : grade.color}
                        testIdPrefix="ambient"
                        onTint={(tint) => setGrade({ color: tint < 0 ? ROOM_AMBIENT_NEUTRAL_COLOR : tint })}
                    />
                    <PercentField label={text('ambient.brightness', 'Luminosità')} value={grade.brightness} limits={ROOM_AMBIENT_LIMITS.brightness} testId="ambient-brightness" onChange={(brightness) => setGrade({ brightness })} />
                    {lightChanged && (
                        <button
                            type="button"
                            data-testid="ambient-light-reset"
                            className="nitro-floorplan-editor__link nitro-floorplan-editor__link--end"
                            onClick={() => setGrade({ color: ROOM_AMBIENT_NEUTRAL_COLOR, brightness: NEUTRAL_ROOM_GRADE.brightness })}
                        >
                            {text('ambient.light.reset', 'Ripristina colore e luminosità')}
                        </button>
                    )}
                    <PercentField label={text('ambient.saturation', 'Saturazione')} value={grade.saturation} limits={ROOM_AMBIENT_LIMITS.saturation} testId="ambient-saturation" onChange={(saturation) => setGrade({ saturation })} />
                    <PercentField label={text('ambient.contrast', 'Contrasto')} value={grade.contrast} limits={ROOM_AMBIENT_LIMITS.contrast} testId="ambient-contrast" onChange={(contrast) => setGrade({ contrast })} />
                    {scheduled && (
                        <button type="button" data-testid="ambient-preset" className="nitro-floorplan-editor__link nitro-floorplan-editor__link--end" onClick={applyPreset}>
                            {text('ambient.preset', 'Ripristina giorno e notte')}
                        </button>
                    )}
                </>
            )}
        </section>
    );
};

type PercentProps = {
    label: string;
    value: number;
    limits: { min: number; max: number };
    testId: string;
    onChange: (value: number) => void;
};

const PercentField: FC<PercentProps> = ({ label, value, limits, testId, onChange }) => (
    <div className="nitro-floorplan-editor__field">
        <span className="nitro-floorplan-editor__label">{label}</span>
        <div className="nitro-floorplan-editor__range">
            <input
                type="range"
                min={limits.min}
                max={limits.max}
                step={1}
                value={value}
                data-testid={testId}
                aria-label={label}
                className="nitro-floorplan-editor__slider"
                style={{ '--floorplan-fill': `${((value - limits.min) / (limits.max - limits.min)) * 100}%` } as CSSProperties}
                onChange={(e) => onChange(e.target.valueAsNumber)}
            />
            <span className="nitro-floorplan-editor__value">{value}%</span>
        </div>
    </div>
);
