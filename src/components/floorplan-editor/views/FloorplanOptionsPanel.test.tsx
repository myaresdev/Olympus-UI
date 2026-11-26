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

    it('shows the clear button only on a tinted surface and removes the tint with it', () => {
        const dispatch = vi.fn();
        const state = { ...initialState, surface: { ...initialState.surface, floorAlpha: 30, floorTint: 0x112233 } };
        const { getByTestId, queryByTestId } = render(<FloorplanOptionsPanel state={state} dispatch={dispatch} />);
        expect(queryByTestId('wall-surface-tint-clear')).toBeNull();
        expect((getByTestId('floor-surface-tint') as HTMLInputElement).value).toBe('#112233');
        expect((getByTestId('floor-surface-alpha') as HTMLInputElement).style.getPropertyValue('--floorplan-fill')).toBe('30%');
        fireEvent.click(getByTestId('floor-surface-tint-clear'));
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SURFACE', floorTint: -1, source: 'local' });
    });

    it('background colour picker starts on black, not struck through, and dispatches SET_SURFACE backgroundColor', () => {
        const dispatch = vi.fn();
        const { getByTestId, queryByTestId } = render(<FloorplanOptionsPanel state={initialState} dispatch={dispatch} />);
        const picker = getByTestId('room-background-tint') as HTMLInputElement;
        expect(picker.value).toBe('#000000');
        expect(picker.parentElement!.className).not.toContain('is-unset');
        expect(getByTestId('floor-surface-tint').parentElement!.className).toContain('is-unset');
        expect(queryByTestId('room-background-tint-clear')).toBeNull();
        fireEvent.change(picker, { target: { value: '#87ceeb' } });
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SURFACE', backgroundColor: 0x87ceeb, source: 'local' });
    });

    it('a coloured background shows its hex and goes back to black with the clear button', () => {
        const dispatch = vi.fn();
        const state = { ...initialState, surface: { ...initialState.surface, backgroundColor: 0x203040 } };
        const { getByTestId } = render(<FloorplanOptionsPanel state={state} dispatch={dispatch} />);
        expect((getByTestId('room-background-tint') as HTMLInputElement).value).toBe('#203040');
        fireEvent.click(getByTestId('room-background-tint-clear'));
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SURFACE', backgroundColor: -1, source: 'local' });
    });

    it('ends with the ambient card, fed by the editor state', () => {
        const dispatch = vi.fn();
        const ambient = { ...initialState.ambient, enabled: true, fixed: { color: 0x8090ff, brightness: 70, saturation: 80, contrast: 110 } };
        const { getByTestId } = render(<FloorplanOptionsPanel state={{ ...initialState, ambient }} dispatch={dispatch} />);
        expect(getByTestId('ambient-enabled').getAttribute('aria-checked')).toBe('true');
        expect((getByTestId('ambient-tint') as HTMLInputElement).value).toBe('#8090ff');
        fireEvent.change(getByTestId('ambient-brightness'), { target: { value: '90' } });
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_AMBIENT', ambient: { ...ambient, fixed: { ...ambient.fixed, brightness: 90 } }, source: 'local' });
    });

    it('names the door and wall-height buttons through the editor texts', () => {
        const state = { ...initialState, door: { x: 0, y: 0, dir: 2 as const } };
        const { getByTestId, getByLabelText } = render(<FloorplanOptionsPanel state={state} dispatch={vi.fn()} />);
        expect(getByTestId('entry-dir-prev').getAttribute('title')).toBe('Rotate left');
        expect(getByTestId('entry-dir').getAttribute('title')).toBe('Direction 2/7 (click to rotate)');
        expect(getByTestId('entry-dir-next').getAttribute('title')).toBe('Rotate right');
        expect(getByLabelText('Lower the walls')).toBeTruthy();
        expect(getByLabelText('Raise the walls')).toBeTruthy();
    });

    it('wall height stepper clamps to the allowed range', () => {
        const dispatch = vi.fn();
        const { getByTestId } = render(<FloorplanOptionsPanel state={{ ...initialState, wallHeight: 3 }} dispatch={dispatch} />);
        fireEvent.change(getByTestId('wall-height'), { target: { value: '99' } });
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_WALL_HEIGHT', value: 16, source: 'local' });
    });
});
