import { Dispatch, FC } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { LocalizeText } from '../../../api';
import { EntryDir, FloorplanAction, FloorplanState, ThicknessLevel } from '../state/types';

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

    return (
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
