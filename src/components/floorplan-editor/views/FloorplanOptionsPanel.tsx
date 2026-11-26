import { CSSProperties, Dispatch, FC } from 'react';
import { FaCaretLeft, FaCaretRight, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { LocalizeText } from '../../../api';
import { MAX_WALL_HEIGHT, MIN_WALL_HEIGHT } from '../state/constants';
import { EntryDir, FloorplanAction, FloorplanState, ThicknessLevel } from '../state/types';
import { FloorplanAmbientCard } from './FloorplanAmbientCard';
import { FloorplanTintField } from './FloorplanTintField';
import { floorplanText as text } from './floorplanText';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
};

const THICKNESS_LEVELS: ThicknessLevel[] = [0, 1, 2, 3];
const THICKNESS_NAMES = ['thinnest', 'thin', 'normal', 'thick'] as const;

const rotateDir = (dir: EntryDir, step: 1 | -1): EntryDir => ((dir + step + 8) & 7) as EntryDir;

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
                        title={text('door.rotate.left', 'Rotate left')}
                        className="nitro-floorplan-editor__segment"
                        onClick={() => setDir(rotateDir(state.door.dir, -1))}
                    >
                        <FaChevronLeft />
                    </button>
                    <button
                        type="button"
                        data-testid="entry-dir"
                        title={text('door.direction', 'Direction %direction%/7 (click to rotate)', ['direction'], [String(state.door.dir)])}
                        className="nitro-floorplan-editor__segment nitro-floorplan-editor__segment--icon"
                        onClick={() => setDir(rotateDir(state.door.dir, 1))}
                    >
                        <i className={`nitro-icon icon-door-direction-${state.door.dir}`} />
                    </button>
                    <button
                        type="button"
                        data-testid="entry-dir-next"
                        title={text('door.rotate.right', 'Rotate right')}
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
                        <button type="button" className="nitro-floorplan-editor__stepper-button" aria-label={text('height.decrease', 'Lower the walls')} onClick={() => setWallHeight(state.wallHeight - 1)}>
                            <FaCaretLeft />
                        </button>
                        <input type="number" data-testid="wall-height" value={state.wallHeight} onChange={(e) => setWallHeight(e.target.valueAsNumber)} />
                        <button type="button" className="nitro-floorplan-editor__stepper-button" aria-label={text('height.increase', 'Raise the walls')} onClick={() => setWallHeight(state.wallHeight + 1)}>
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

            <section className="nitro-floorplan-editor__card">
                <span className="nitro-floorplan-editor__card-title">{text('background', 'Sfondo')}</span>
                <FloorplanTintField
                    tint={state.surface.backgroundColor}
                    testIdPrefix="room-background"
                    label={text('background.color', 'Colore')}
                    unsetLabel={text('background.none', 'Nero')}
                    clearLabel={text('background.clear', 'Torna al nero')}
                    unsetColor="#000000"
                    onTint={(backgroundColor) => dispatch({ type: 'SET_SURFACE', backgroundColor, source: 'local' })}
                />
            </section>

            <FloorplanAmbientCard ambient={state.ambient} dispatch={dispatch} />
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
    const opacity = text('opacity', 'Opacità');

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
            <FloorplanTintField tint={tint} testIdPrefix={testIdPrefix} onTint={onTint} />
        </>
    );
};
