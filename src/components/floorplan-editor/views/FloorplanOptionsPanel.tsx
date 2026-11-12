import { CSSProperties, Dispatch, FC } from 'react';
import { FaCaretLeft, FaCaretRight, FaChevronLeft, FaChevronRight, FaTimes } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback } from '../../../api';
import { MAX_WALL_HEIGHT, MIN_WALL_HEIGHT, SURFACE_TINT_NONE } from '../state/constants';
import { EntryDir, FloorplanAction, FloorplanState, ThicknessLevel } from '../state/types';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
};

const THICKNESS_LEVELS: ThicknessLevel[] = [0, 1, 2, 3];
const THICKNESS_NAMES = ['thinnest', 'thin', 'normal', 'thick'] as const;

const rotateDir = (dir: EntryDir, step: 1 | -1): EntryDir => ((dir + step + 8) & 7) as EntryDir;

const text = (key: string, fallback: string) => localizeWithFallback(`floor.plan.editor.${key}`, fallback);

const tintToHex = (tint: number): string => (tint < 0 ? '#ffffff' : `#${(tint & 0xffffff).toString(16).padStart(6, '0')}`);
const hexToTint = (hex: string): number => {
    const n = parseInt(hex.replace('#', ''), 16);
    return Number.isFinite(n) ? n & 0xffffff : SURFACE_TINT_NONE;
};

export const FloorplanOptionsPanel: FC<Props> = ({ state, dispatch }) => {
    const setDir = (next: EntryDir) => dispatch({ type: 'SET_DOOR_DIR', dir: next, source: 'local' });
    const setWall = (t: ThicknessLevel) => dispatch({ type: 'SET_THICKNESS', wall: t, source: 'local' });
    const setFloor = (t: ThicknessLevel) => dispatch({ type: 'SET_THICKNESS', floor: t, source: 'local' });
    const setWallHeight = (value: number) => {
        if (Number.isNaN(value) || value <= 0) value = MIN_WALL_HEIGHT;
        if (value > MAX_WALL_HEIGHT) value = MAX_WALL_HEIGHT;
        dispatch({ type: 'SET_WALL_HEIGHT', value, source: 'local' });
    };

    return (
        <aside className="nitro-floorplan-editor__side">
            <section className="nitro-floorplan-editor__card nitro-floorplan-editor__card--inline">
                <span className="nitro-floorplan-editor__card-title">{text('group.door', 'Ingresso')}</span>
                <div className="nitro-floorplan-editor__segments nitro-floorplan-editor__segments--door">
                    <button
                        type="button"
                        data-testid="entry-dir-prev"
                        title="Rotate left"
                        className="nitro-floorplan-editor__segment"
                        onClick={() => setDir(rotateDir(state.door.dir, -1))}
                    >
                        <FaChevronLeft />
                    </button>
                    <button
                        type="button"
                        data-testid="entry-dir"
                        title={`Direction ${state.door.dir}/7 (click to rotate)`}
                        className="nitro-floorplan-editor__segment nitro-floorplan-editor__segment--icon"
                        onClick={() => setDir(rotateDir(state.door.dir, 1))}
                    >
                        <i className={`nitro-icon icon-door-direction-${state.door.dir}`} />
                    </button>
                    <button
                        type="button"
                        data-testid="entry-dir-next"
                        title="Rotate right"
                        className="nitro-floorplan-editor__segment"
                        onClick={() => setDir(rotateDir(state.door.dir, 1))}
                    >
                        <FaChevronRight />
                    </button>
                </div>
            </section>

            <section className="nitro-floorplan-editor__card">
                <span className="nitro-floorplan-editor__card-title">{text('walls', 'Pareti')}</span>
                <ThicknessSegmented value={state.thickness.wall} onChange={setWall} testIdPrefix="wall-thickness" labelKeyPrefix="navigator.roomsettings.wall_thickness" />
                <div className="nitro-floorplan-editor__field">
                    <span className="nitro-floorplan-editor__label">{text('height', 'Altezza')}</span>
                    <div className="nitro-floorplan-editor__stepper">
                        <button type="button" className="nitro-floorplan-editor__stepper-button" aria-label="-" onClick={() => setWallHeight(state.wallHeight - 1)}>
                            <FaCaretLeft />
                        </button>
                        <input type="number" data-testid="wall-height" value={state.wallHeight} onChange={(e) => setWallHeight(e.target.valueAsNumber)} />
                        <button type="button" className="nitro-floorplan-editor__stepper-button" aria-label="+" onClick={() => setWallHeight(state.wallHeight + 1)}>
                            <FaCaretRight />
                        </button>
                    </div>
                </div>
                <SurfaceFields
                    alpha={state.surface.wallAlpha}
                    tint={state.surface.wallTint}
                    testIdPrefix="wall-surface"
                    onAlpha={(wallAlpha) => dispatch({ type: 'SET_SURFACE', wallAlpha, source: 'local' })}
                    onTint={(wallTint) => dispatch({ type: 'SET_SURFACE', wallTint, source: 'local' })}
                />
            </section>

            <section className="nitro-floorplan-editor__card">
                <span className="nitro-floorplan-editor__card-title">{text('floor', 'Pavimento')}</span>
                <ThicknessSegmented value={state.thickness.floor} onChange={setFloor} testIdPrefix="floor-thickness" labelKeyPrefix="navigator.roomsettings.floor_thickness" />
                <SurfaceFields
                    alpha={state.surface.floorAlpha}
                    tint={state.surface.floorTint}
                    testIdPrefix="floor-surface"
                    onAlpha={(floorAlpha) => dispatch({ type: 'SET_SURFACE', floorAlpha, source: 'local' })}
                    onTint={(floorTint) => dispatch({ type: 'SET_SURFACE', floorTint, source: 'local' })}
                />
            </section>
        </aside>
    );
};

type SegmentedProps = {
    value: ThicknessLevel;
    onChange: (next: ThicknessLevel) => void;
    testIdPrefix: string;
    labelKeyPrefix: string;
};

const ThicknessSegmented: FC<SegmentedProps> = ({ value, onChange, testIdPrefix, labelKeyPrefix }) => {
    const label = text('thickness', 'Spessore');

    return (
        <div className="nitro-floorplan-editor__field">
            <span className="nitro-floorplan-editor__label">{label}</span>
            <div className="nitro-floorplan-editor__segments" role="group" aria-label={label}>
                {THICKNESS_LEVELS.map((t) => {
                    const name = LocalizeText(`${labelKeyPrefix}.${THICKNESS_NAMES[t]}`);

                    return (
                        <button
                            key={`${testIdPrefix}-${t}`}
                            type="button"
                            data-testid={`${testIdPrefix}-${t}`}
                            title={name}
                            aria-label={name}
                            aria-pressed={value === t}
                            className={`nitro-floorplan-editor__segment${value === t ? ' is-active' : ''}`}
                            onClick={() => onChange(t)}
                        >
                            <span className={`nitro-floorplan-editor__thickness nitro-floorplan-editor__thickness--${t}`} />
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

type SurfaceProps = {
    alpha: number;
    tint: number;
    testIdPrefix: string;
    onAlpha: (alpha: number) => void;
    onTint: (tint: number) => void;
};

const SurfaceFields: FC<SurfaceProps> = ({ alpha, tint, testIdPrefix, onAlpha, onTint }) => {
    const unset = tint === SURFACE_TINT_NONE;
    const hex = tintToHex(tint);
    const opacity = text('opacity', 'Opacità');
    const tintLabel = text('tint', 'Tinta');

    return (
        <>
            <div className="nitro-floorplan-editor__field">
                <span className="nitro-floorplan-editor__label">{opacity}</span>
                <div className="nitro-floorplan-editor__range">
                    <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={alpha}
                        data-testid={`${testIdPrefix}-alpha`}
                        aria-label={opacity}
                        className="nitro-floorplan-editor__slider"
                        style={{ '--floorplan-fill': `${alpha}%` } as CSSProperties}
                        onChange={(e) => onAlpha(e.target.valueAsNumber)}
                    />
                    <span className="nitro-floorplan-editor__value">{alpha}%</span>
                </div>
            </div>
            <div className="nitro-floorplan-editor__field">
                <span className="nitro-floorplan-editor__label">{tintLabel}</span>
                <div className="nitro-floorplan-editor__tint">
                    <label className={`nitro-floorplan-editor__swatch${unset ? ' is-unset' : ''}`} style={{ '--floorplan-swatch': hex } as CSSProperties}>
                        <input type="color" value={hex} data-testid={`${testIdPrefix}-tint`} aria-label={tintLabel} onChange={(e) => onTint(hexToTint(e.target.value))} />
                    </label>
                    <span className="nitro-floorplan-editor__value nitro-floorplan-editor__value--tint">{unset ? text('tint.none', 'Nessuna') : hex.toUpperCase()}</span>
                    {!unset && (
                        <button
                            type="button"
                            data-testid={`${testIdPrefix}-tint-clear`}
                            className="nitro-floorplan-editor__stepper-button"
                            title={text('tint.clear', 'Rimuovi tinta')}
                            aria-label={text('tint.clear', 'Rimuovi tinta')}
                            onClick={() => onTint(SURFACE_TINT_NONE)}
                        >
                            <FaTimes />
                        </button>
                    )}
                </div>
            </div>
        </>
    );
};
