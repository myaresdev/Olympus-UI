import type { IRoomAmbient } from '@olympus/renderer';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 10:00 hotel time: inside the day of the preset, ruled by its 09:00 keyframe.
vi.mock('../../../hooks/rooms/useHotelMinuteOfDay', () => ({ useHotelMinuteOfDay: () => 600 }));

const dispatchUiEvent = vi.fn();
vi.mock('../../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../../api')>();
    return { ...actual, DispatchUiEvent: (event: unknown) => dispatchUiEvent(event) };
});

import { DAY_NIGHT_KEYFRAMES, DEFAULT_ROOM_AMBIENT, ROOM_AMBIENT_SCHEDULE, RoomWidgetUpdateAmbientPreviewEvent } from '../../../api';
import { FloorplanAmbientCard } from './FloorplanAmbientCard';

const fixed: IRoomAmbient = { ...DEFAULT_ROOM_AMBIENT, enabled: true, fixed: { color: 0x8090ff, brightness: 70, saturation: 80, contrast: 110 } };
const cycle: IRoomAmbient = { ...DEFAULT_ROOM_AMBIENT, enabled: true, mode: ROOM_AMBIENT_SCHEDULE, keyframes: DAY_NIGHT_KEYFRAMES };

const lastPreview = () => dispatchUiEvent.mock.calls[dispatchUiEvent.mock.calls.length - 1][0] as RoomWidgetUpdateAmbientPreviewEvent;

describe('FloorplanAmbientCard', () => {
    beforeEach(() => dispatchUiEvent.mockClear());
    afterEach(() => cleanup());

    it('switched off shows the switch alone and turns the ambient on with it', () => {
        const dispatch = vi.fn();
        const { getByTestId, queryByTestId } = render(<FloorplanAmbientCard ambient={DEFAULT_ROOM_AMBIENT} dispatch={dispatch} />);

        expect(getByTestId('ambient-enabled').getAttribute('aria-checked')).toBe('false');
        expect(queryByTestId('ambient-mode-fixed')).toBeNull();
        expect(queryByTestId('ambient-brightness')).toBeNull();

        fireEvent.click(getByTestId('ambient-enabled'));

        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_AMBIENT', ambient: { ...DEFAULT_ROOM_AMBIENT, enabled: true }, source: 'local' });
    });

    it('fixed mode edits the one grade: tint, brightness, saturation, contrast', () => {
        const dispatch = vi.fn();
        const { getByTestId, queryByTestId } = render(<FloorplanAmbientCard ambient={fixed} dispatch={dispatch} />);

        expect(queryByTestId('ambient-scrub')).toBeNull();
        expect((getByTestId('ambient-tint') as HTMLInputElement).value).toBe('#8090ff');
        expect((getByTestId('ambient-brightness') as HTMLInputElement).value).toBe('70');
        // 70 on a 30..150 scale is a third of the rail.
        expect((getByTestId('ambient-brightness') as HTMLInputElement).style.getPropertyValue('--floorplan-fill')).toMatch(/^33\.3/);

        fireEvent.change(getByTestId('ambient-brightness'), { target: { value: '120' } });
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_AMBIENT', ambient: { ...fixed, fixed: { ...fixed.fixed, brightness: 120 } }, source: 'local' });

        fireEvent.change(getByTestId('ambient-saturation'), { target: { value: '0' } });
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_AMBIENT', ambient: { ...fixed, fixed: { ...fixed.fixed, saturation: 0 } }, source: 'local' });

        fireEvent.change(getByTestId('ambient-contrast'), { target: { value: '90' } });
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_AMBIENT', ambient: { ...fixed, fixed: { ...fixed.fixed, contrast: 90 } }, source: 'local' });

        fireEvent.change(getByTestId('ambient-tint'), { target: { value: '#ff8800' } });
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_AMBIENT', ambient: { ...fixed, fixed: { ...fixed.fixed, color: 0xff8800 } }, source: 'local' });

        fireEvent.click(getByTestId('ambient-tint-clear'));
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_AMBIENT', ambient: { ...fixed, fixed: { ...fixed.fixed, color: 0xffffff } }, source: 'local' });
    });

    it('the first switch to the day cycle brings the day and night preset, later ones keep the keyframes', () => {
        const dispatch = vi.fn();
        const { getByTestId, rerender } = render(<FloorplanAmbientCard ambient={fixed} dispatch={dispatch} />);

        fireEvent.click(getByTestId('ambient-mode-schedule'));
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_AMBIENT', ambient: { ...fixed, mode: ROOM_AMBIENT_SCHEDULE, keyframes: DAY_NIGHT_KEYFRAMES }, source: 'local' });

        const own = { ...fixed, keyframes: DAY_NIGHT_KEYFRAMES.slice(0, 2) };
        rerender(<FloorplanAmbientCard ambient={own} dispatch={dispatch} />);
        fireEvent.click(getByTestId('ambient-mode-schedule'));
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_AMBIENT', ambient: { ...own, mode: ROOM_AMBIENT_SCHEDULE }, source: 'local' });
    });

    it('the day cycle lists its keyframes and edits the one that rules the hotel time', () => {
        const dispatch = vi.fn();
        const { getByTestId } = render(<FloorplanAmbientCard ambient={cycle} dispatch={dispatch} />);

        for (const keyframe of DAY_NIGHT_KEYFRAMES) expect(getByTestId(`ambient-keyframe-${keyframe.minute}`)).toBeTruthy();
        expect(getByTestId('ambient-shown-time').textContent).toBe('10:00');
        expect(getByTestId('ambient-keyframe-540').getAttribute('aria-pressed')).toBe('true');
        expect((getByTestId('ambient-keyframe-time') as HTMLInputElement).value).toBe('09:00');
        expect((getByTestId('ambient-scrub').parentElement as HTMLElement).style.getPropertyValue('--floorplan-daybar')).toContain('linear-gradient(to right');

        fireEvent.change(getByTestId('ambient-brightness'), { target: { value: '110' } });

        const sent = dispatch.mock.calls[dispatch.mock.calls.length - 1][0].ambient as IRoomAmbient;
        expect(sent.keyframes.find((keyframe) => keyframe.minute === 540).brightness).toBe(110);
        expect(sent.keyframes.filter((keyframe) => keyframe.minute !== 540)).toEqual(DAY_NIGHT_KEYFRAMES.filter((keyframe) => keyframe.minute !== 540));
        expect(sent.fixed).toEqual(cycle.fixed);
    });

    it('previews in the room: follows hotel time, pins the minute being tried, clears on unmount', () => {
        const { getByTestId, queryByTestId, unmount } = render(<FloorplanAmbientCard ambient={cycle} dispatch={vi.fn()} />);

        expect(lastPreview().type).toBe(RoomWidgetUpdateAmbientPreviewEvent.PREVIEW);
        expect(lastPreview().ambient).toBe(cycle);
        expect(lastPreview().minute).toBeNull();
        expect(queryByTestId('ambient-scrub-reset')).toBeNull();

        fireEvent.change(getByTestId('ambient-scrub'), { target: { value: '1200' } });
        expect(lastPreview().minute).toBe(1200);
        expect(getByTestId('ambient-shown-time').textContent).toBe('20:00');
        expect(getByTestId('ambient-keyframe-1170').getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(getByTestId('ambient-keyframe-300'));
        expect(lastPreview().minute).toBe(300);

        fireEvent.click(getByTestId('ambient-scrub-reset'));
        expect(lastPreview().minute).toBeNull();
        expect(getByTestId('ambient-shown-time').textContent).toBe('10:00');

        unmount();
        expect(lastPreview().type).toBe(RoomWidgetUpdateAmbientPreviewEvent.CLEAR_PREVIEW);
    });

    it('a fixed ambient is previewed without a pinned minute', () => {
        render(<FloorplanAmbientCard ambient={fixed} dispatch={vi.fn()} />);

        expect(lastPreview().ambient).toBe(fixed);
        expect(lastPreview().minute).toBeNull();
    });

    it('adds a keyframe at the shown time with the blend of that moment, on a free slot', () => {
        const dispatch = vi.fn();
        const { getByTestId } = render(<FloorplanAmbientCard ambient={cycle} dispatch={dispatch} />);

        fireEvent.click(getByTestId('ambient-keyframe-add'));
        let sent = dispatch.mock.calls[dispatch.mock.calls.length - 1][0].ambient as IRoomAmbient;
        expect(sent.keyframes).toHaveLength(DAY_NIGHT_KEYFRAMES.length + 1);
        expect(sent.keyframes[sent.keyframes.length - 1]).toEqual({ minute: 600, color: 0xffffff, brightness: 100, saturation: 100, contrast: 100 });

        // 09:00 is taken: the new keyframe lands half an hour later.
        fireEvent.change(getByTestId('ambient-scrub'), { target: { value: '540' } });
        fireEvent.click(getByTestId('ambient-keyframe-add'));
        sent = dispatch.mock.calls[dispatch.mock.calls.length - 1][0].ambient as IRoomAmbient;
        expect(sent.keyframes[sent.keyframes.length - 1].minute).toBe(570);
    });

    it('stops offering new keyframes at the maximum', () => {
        const full = { ...cycle, keyframes: Array.from({ length: 8 }, (_, index) => ({ ...DAY_NIGHT_KEYFRAMES[0], minute: index * 60 })) };
        const { queryByTestId } = render(<FloorplanAmbientCard ambient={full} dispatch={vi.fn()} />);

        expect(queryByTestId('ambient-keyframe-add')).toBeNull();
    });

    it('moves and removes the selected keyframe, never onto another one and never the last', () => {
        const dispatch = vi.fn();
        const { getByTestId, queryByTestId, rerender } = render(<FloorplanAmbientCard ambient={cycle} dispatch={dispatch} />);

        fireEvent.change(getByTestId('ambient-keyframe-time'), { target: { value: '10:30' } });
        let sent = dispatch.mock.calls[dispatch.mock.calls.length - 1][0].ambient as IRoomAmbient;
        expect(sent.keyframes.map((keyframe) => keyframe.minute)).toEqual([300, 420, 630, 1020, 1170, 1320]);

        dispatch.mockClear();
        fireEvent.change(getByTestId('ambient-keyframe-time'), { target: { value: '17:00' } });
        expect(dispatch).not.toHaveBeenCalled();

        fireEvent.click(getByTestId('ambient-keyframe-remove'));
        sent = dispatch.mock.calls[dispatch.mock.calls.length - 1][0].ambient as IRoomAmbient;
        expect(sent.keyframes.map((keyframe) => keyframe.minute)).toEqual([300, 420, 1020, 1170, 1320]);

        rerender(<FloorplanAmbientCard ambient={{ ...cycle, keyframes: DAY_NIGHT_KEYFRAMES.slice(0, 1) }} dispatch={dispatch} />);
        expect(queryByTestId('ambient-keyframe-remove')).toBeNull();
    });

    it('the reset link brings colour and brightness back to neutral and leaves saturation and contrast alone', () => {
        const dispatch = vi.fn();
        const { getByTestId } = render(<FloorplanAmbientCard ambient={fixed} dispatch={dispatch} />);

        fireEvent.click(getByTestId('ambient-light-reset'));

        expect(dispatch).toHaveBeenLastCalledWith({
            type: 'SET_AMBIENT',
            ambient: { ...fixed, fixed: { color: 0xffffff, brightness: 100, saturation: 80, contrast: 110 } },
            source: 'local'
        });
    });

    it('offers the reset only while colour or brightness is off neutral', () => {
        const neutral = { ...fixed, fixed: { color: 0xffffff, brightness: 100, saturation: 80, contrast: 110 } };
        const { queryByTestId, rerender } = render(<FloorplanAmbientCard ambient={neutral} dispatch={vi.fn()} />);

        expect(queryByTestId('ambient-light-reset')).toBeNull();

        rerender(<FloorplanAmbientCard ambient={{ ...neutral, fixed: { ...neutral.fixed, brightness: 90 } }} dispatch={vi.fn()} />);

        expect(queryByTestId('ambient-light-reset')).toBeTruthy();
    });

    it('in the day cycle the reset acts on the selected keyframe only', () => {
        const dispatch = vi.fn();
        const { getByTestId, queryByTestId } = render(<FloorplanAmbientCard ambient={cycle} dispatch={dispatch} />);

        expect(queryByTestId('ambient-light-reset')).toBeNull();

        fireEvent.click(getByTestId('ambient-keyframe-300'));
        fireEvent.click(getByTestId('ambient-light-reset'));

        const sent = dispatch.mock.calls[dispatch.mock.calls.length - 1][0].ambient as IRoomAmbient;
        expect(sent.keyframes.find((keyframe) => keyframe.minute === 300)).toEqual({ minute: 300, color: 0xffffff, brightness: 100, saturation: 85, contrast: 105 });
        expect(sent.keyframes.filter((keyframe) => keyframe.minute !== 300)).toEqual(DAY_NIGHT_KEYFRAMES.filter((keyframe) => keyframe.minute !== 300));
    });

    it('the preset link puts the day and night keyframes back', () => {
        const dispatch = vi.fn();
        const own = { ...cycle, keyframes: DAY_NIGHT_KEYFRAMES.slice(0, 2) };
        const { getByTestId } = render(<FloorplanAmbientCard ambient={own} dispatch={dispatch} />);

        fireEvent.click(getByTestId('ambient-preset'));

        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_AMBIENT', ambient: { ...own, keyframes: DAY_NIGHT_KEYFRAMES }, source: 'local' });
    });
});
