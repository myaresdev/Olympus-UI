import { Dispatch, FC } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback } from '../../../api';
import { SURFACE_TINT_NONE } from '../state/constants';
import { EntryDir, FloorplanAction, FloorplanState, SurfaceStyle, ThicknessLevel } from '../state/types';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
};

const THICKNESS_LEVELS: ThicknessLevel[] = [0, 1, 2, 3];
const THICKNESS_NAMES = ['thinnest', 'thin', 'normal', 'thick'] as const;

const rotateDir = (dir: EntryDir, step: 1 | -1): EntryDir => ((dir + step + 8) & 7) as EntryDir;

const surfaceText = (key: string, fallback: string) => localizeWithFallback(`floor.plan.editor.surfaces.${key}`, fallback);

const tintToHex = (tint: number): string => (tint < 0 ? '#ffffff' : `#${(tint & 0xffffff).toString(16).padStart(6, '0')}`);
const hexToTint = (hex: string): number => {
    const n = parseInt(hex.replace('#', ''), 16);
    return Number.isFinite(n) ? n & 0xffffff : SURFACE_TINT_NONE;
};

export const FloorplanOptionsPanel: FC<Props> = ({ state, dispatch }) => {
    const setDir = (next: EntryDir) => dispatch({ type: 'SET_DOOR_DIR', dir: next, source: 'local' });
    const setWall = (t: ThicknessLevel) => dispatch({ type: 'SET_THICKNESS', wall: t, source: 'local' });
    const setFloor = (t: ThicknessLevel) => dispatch({ type: 'SET_THICKNESS', floor: t, source: 'local' });

    return (
        <>
        <div className="nitro-floorplan-editor__row">
            <div className="nitro-floorplan-editor__group">
                <span className="nitro-floorplan-editor__label">{LocalizeText('floor.plan.editor.enter.direction')}</span>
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
            </div>

            <ThicknessSegmented
                label="Walls"
                value={state.thickness.wall}
                onChange={setWall}
                testIdPrefix="wall-thickness"
                labelKeyPrefix="navigator.roomsettings.wall_thickness"
            />

            <ThicknessSegmented
                label="Floors"
                value={state.thickness.floor}
                onChange={setFloor}
                testIdPrefix="floor-thickness"
                labelKeyPrefix="navigator.roomsettings.floor_thickness"
            />
        </div>
        <div className="nitro-floorplan-editor__row nitro-floorplan-editor__row--surfaces" data-testid="surfaces">
            <span className="nitro-floorplan-editor__label">{surfaceText('title', 'Superfici')}</span>
            <SurfaceControls
                label={surfaceText('walls', 'Pareti')}
                alpha={state.surface.wallAlpha}
                tint={state.surface.wallTint}
                testIdPrefix="wall-surface"
                onAlpha={(wallAlpha) => dispatch({ type: 'SET_SURFACE', wallAlpha, source: 'local' })}
                onTint={(wallTint) => dispatch({ type: 'SET_SURFACE', wallTint, source: 'local' })}
                onReset={() => dispatch({ type: 'SET_SURFACE', wallAlpha: 100, wallTint: SURFACE_TINT_NONE, source: 'local' })}
            />
            <SurfaceControls
                label={surfaceText('floor', 'Pavimento')}
                alpha={state.surface.floorAlpha}
                tint={state.surface.floorTint}
                testIdPrefix="floor-surface"
                onAlpha={(floorAlpha) => dispatch({ type: 'SET_SURFACE', floorAlpha, source: 'local' })}
                onTint={(floorTint) => dispatch({ type: 'SET_SURFACE', floorTint, source: 'local' })}
                onReset={() => dispatch({ type: 'SET_SURFACE', floorAlpha: 100, floorTint: SURFACE_TINT_NONE, source: 'local' })}
            />
        </div>
        </>
    );
};

type SurfaceProps = {
    label: string;
    alpha: SurfaceStyle['wallAlpha'];
    tint: SurfaceStyle['wallTint'];
    testIdPrefix: string;
    onAlpha: (alpha: number) => void;
    onTint: (tint: number) => void;
    onReset: () => void;
};

const SurfaceControls: FC<SurfaceProps> = ({ label, alpha, tint, testIdPrefix, onAlpha, onTint, onReset }) => {
    const isDefault = alpha === 100 && tint === SURFACE_TINT_NONE;
    return (
        <div className="nitro-floorplan-editor__group nitro-floorplan-editor__surface">
            <span className="nitro-floorplan-editor__label">{label}</span>
            <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={alpha}
                data-testid={`${testIdPrefix}-alpha`}
                title={surfaceText('opacity', 'Opacità')}
                aria-label={`${label} ${surfaceText('opacity', 'Opacità')}`}
                className="nitro-floorplan-editor__slider"
                onChange={(e) => onAlpha(e.target.valueAsNumber)}
            />
            <span className="nitro-floorplan-editor__value">{alpha}%</span>
            <input
                type="color"
                value={tintToHex(tint)}
                data-testid={`${testIdPrefix}-tint`}
                title={surfaceText('tint', 'Tinta')}
                aria-label={`${label} ${surfaceText('tint', 'Tinta')}`}
                className={`nitro-floorplan-editor__color${tint === SURFACE_TINT_NONE ? ' is-unset' : ''}`}
                onChange={(e) => onTint(hexToTint(e.target.value))}
            />
            <button
                type="button"
                data-testid={`${testIdPrefix}-reset`}
                className="nitro-floorplan-editor__pill nitro-floorplan-editor__pill--compact"
                disabled={isDefault}
                title={surfaceText('reset', 'Ripristina')}
                onClick={onReset}
            >
                {surfaceText('reset', 'Ripristina')}
            </button>
        </div>
    );
};

type SegmentedProps = {
    label: string;
    value: ThicknessLevel;
    onChange: (next: ThicknessLevel) => void;
    testIdPrefix: string;
    labelKeyPrefix: string;
};

const ThicknessSegmented: FC<SegmentedProps> = ({ label, value, onChange, testIdPrefix, labelKeyPrefix }) => {
    return (
        <div className="nitro-floorplan-editor__group">
            <span className="nitro-floorplan-editor__label">{label}</span>
            <div className="nitro-floorplan-editor__segments">
                {THICKNESS_LEVELS.map((t) => (
                    <button
                        key={`${testIdPrefix}-${t}`}
                        type="button"
                        data-testid={`${testIdPrefix}-${t}`}
                        title={LocalizeText(`${labelKeyPrefix}.${THICKNESS_NAMES[t]}`)}
                        className={`nitro-floorplan-editor__segment${value === t ? ' is-active' : ''}`}
                        onClick={() => onChange(t)}
                    >
                        {LocalizeText(`${labelKeyPrefix}.${THICKNESS_NAMES[t]}`)}
                    </button>
                ))}
            </div>
        </div>
    );
};
