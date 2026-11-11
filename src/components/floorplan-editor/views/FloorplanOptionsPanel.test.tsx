import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialState } from '../state/reducer';
import { FloorplanOptionsPanel } from './FloorplanOptionsPanel';

describe('FloorplanOptionsPanel', () => {
    afterEach(() => cleanup());
    it('clicking entry direction cycles 0..7', () => {
        const dispatch = vi.fn();
        const state = { ...initialState, door: { x: 0, y: 0, dir: 2 as const } };
        const { getByTestId } = render(<FloorplanOptionsPanel state={state} dispatch={dispatch} />);
        fireEvent.click(getByTestId('entry-dir'));
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_DOOR_DIR', dir: 3, source: 'local' });
    });

    it('wraps from 7 back to 0', () => {
        const dispatch = vi.fn();
        const state = { ...initialState, door: { x: 0, y: 0, dir: 7 as const } };
        const { getByTestId } = render(<FloorplanOptionsPanel state={state} dispatch={dispatch} />);
        fireEvent.click(getByTestId('entry-dir'));
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_DOOR_DIR', dir: 0, source: 'local' });
    });

    it('wall thickness button dispatches SET_THICKNESS', () => {
        const dispatch = vi.fn();
        const { getByTestId } = render(<FloorplanOptionsPanel state={initialState} dispatch={dispatch} />);
        fireEvent.click(getByTestId('wall-thickness-3'));
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_THICKNESS', wall: 3, source: 'local' });
    });

    it('floor thickness button dispatches SET_THICKNESS', () => {
        const dispatch = vi.fn();
        const { getByTestId } = render(<FloorplanOptionsPanel state={initialState} dispatch={dispatch} />);
        fireEvent.click(getByTestId('floor-thickness-0'));
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_THICKNESS', floor: 0, source: 'local' });
    });

    it('wall opacity slider dispatches SET_SURFACE wallAlpha', () => {
        const dispatch = vi.fn();
        const { getByTestId } = render(<FloorplanOptionsPanel state={initialState} dispatch={dispatch} />);
        fireEvent.change(getByTestId('wall-surface-alpha'), { target: { value: '40' } });
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SURFACE', wallAlpha: 40, source: 'local' });
    });

    it('floor tint picker dispatches SET_SURFACE floorTint as 0xRRGGBB', () => {
        const dispatch = vi.fn();
        const { getByTestId } = render(<FloorplanOptionsPanel state={initialState} dispatch={dispatch} />);
        fireEvent.change(getByTestId('floor-surface-tint'), { target: { value: '#ff8800' } });
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SURFACE', floorTint: 0xff8800, source: 'local' });
    });

    it('reset is disabled at defaults and restores alpha 100 / no tint otherwise', () => {
        const dispatch = vi.fn();
        const state = { ...initialState, surface: { ...initialState.surface, floorAlpha: 30, floorTint: 0x112233 } };
        const { getByTestId } = render(<FloorplanOptionsPanel state={state} dispatch={dispatch} />);
        expect((getByTestId('wall-surface-reset') as HTMLButtonElement).disabled).toBe(true);
        expect((getByTestId('floor-surface-tint') as HTMLInputElement).value).toBe('#112233');
        fireEvent.click(getByTestId('floor-surface-reset'));
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SURFACE', floorAlpha: 100, floorTint: -1, source: 'local' });
    });
});
