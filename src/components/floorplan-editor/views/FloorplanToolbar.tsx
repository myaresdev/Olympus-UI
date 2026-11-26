import { Dispatch, FC } from 'react';
import { FaHandPaper, FaRedo, FaUndo } from 'react-icons/fa';
import { LocalizeText } from '../../../api';
import { FloorActionMode, FloorplanAction, FloorplanState } from '../state/types';
import { floorplanText as text } from './floorplanText';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
    canUndo?: boolean;
    canRedo?: boolean;
    onUndo?: () => void;
    onRedo?: () => void;
    panMode?: boolean;
    setPanMode?: (next: boolean) => void;
    includeDoor?: boolean;
};

const BRUSH_BUTTONS: { id: string; mode: FloorActionMode; iconClass: string }[] = [
    { id: 'tool-set', mode: 'SET', iconClass: 'icon-set-tile' },
    { id: 'tool-unset', mode: 'UNSET', iconClass: 'icon-unset-tile' },
    { id: 'tool-up', mode: 'UP', iconClass: 'icon-increase-height' },
    { id: 'tool-down', mode: 'DOWN', iconClass: 'icon-decrease-height' },
    { id: 'tool-door', mode: 'DOOR', iconClass: 'icon-set-door' }
];

export const FloorplanToolbar: FC<Props> = ({ state, dispatch, canUndo, canRedo, onUndo, onRedo, panMode, setPanMode, includeDoor = true }) => {
    const exitPan = () => {
        if (panMode && setPanMode) setPanMode(false);
    };

    return (
        <div className="nitro-floorplan-editor__row">
            <div className="nitro-floorplan-editor__tools" role="toolbar" aria-label={LocalizeText('floor.plan.editor.draw.mode')}>
                {setPanMode && (
                    <button
                        type="button"
                        data-testid="tool-pan"
                        data-active={panMode ? 'true' : 'false'}
                        title={panMode ? 'Hand mode active — drag to pan the view' : 'Hand mode — drag to pan the view'}
                        className={`nitro-floorplan-editor__tool${panMode ? ' is-active' : ''}`}
                        onClick={() => setPanMode(!panMode)}
                    >
                        <FaHandPaper />
                    </button>
                )}
                {BRUSH_BUTTONS.filter((button) => includeDoor || button.mode !== 'DOOR').map((b) => {
                    const active = state.brush.action === b.mode && !panMode;

                    return (
                        <button
                            key={b.id}
                            type="button"
                            data-testid={b.id}
                            data-active={active ? 'true' : 'false'}
                            className={`nitro-floorplan-editor__tool${active ? ' is-active' : ''}`}
                            onClick={() => {
                                exitPan();
                                dispatch({ type: 'BRUSH_SET', action: b.mode });
                            }}
                        >
                            <i className={`nitro-icon ${b.iconClass}`} />
                        </button>
                    );
                })}
                <button
                    type="button"
                    data-testid="tool-select-all"
                    className="nitro-floorplan-editor__tool"
                    title={state.brush.action === 'UNSET' ? 'Erase all tiles' : 'Apply brush to all tiles'}
                    onClick={() => {
                        exitPan();
                        dispatch({ type: 'SELECT_ALL' });
                        dispatch({ type: 'APPLY_BRUSH_TO_SELECTION', source: 'local' });
                    }}
                >
                    <i className={`nitro-icon ${state.brush.action === 'UNSET' ? 'icon-set-deselect' : 'icon-set-select'}`} />
                </button>
                <button
                    type="button"
                    data-testid="tool-square-select"
                    data-active={state.squareSelect && !panMode ? 'true' : 'false'}
                    title={
                        state.squareSelect && !panMode
                            ? 'Rectangular selection mode active — drag on the canvas to apply the brush'
                            : 'Rectangular selection — apply the brush to all tiles in an area'
                    }
                    className={`nitro-floorplan-editor__tool${state.squareSelect && !panMode ? ' is-active' : ''}`}
                    onClick={() => {
                        exitPan();
                        dispatch({ type: 'SQUARE_SELECT_TOGGLE' });
                    }}
                >
                    <i className="nitro-icon icon-set-squaresselect" />
                </button>
                {(onUndo || onRedo) && (
                    <>
                        <span className="nitro-floorplan-editor__divider" />
                        <button
                            type="button"
                            data-testid="tool-undo"
                            title={text('undo', 'Undo (Ctrl+Z)')}
                            className="nitro-floorplan-editor__tool"
                            disabled={!canUndo}
                            onClick={canUndo && onUndo ? onUndo : undefined}
                        >
                            <FaUndo />
                        </button>
                        <button
                            type="button"
                            data-testid="tool-redo"
                            title={text('redo', 'Redo (Ctrl+Shift+Z)')}
                            className="nitro-floorplan-editor__tool"
                            disabled={!canRedo}
                            onClick={canRedo && onRedo ? onRedo : undefined}
                        >
                            <FaRedo />
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};
