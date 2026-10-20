import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const dispatchMouseEvent = vi.fn();

// What the room engine would answer about the furni being moved: `null` when
// nothing is, otherwise the ghost's location, which `mousemove` updates.
let selectedData: { id: number; category: number; operation: string } = null;
let ghostLocation: { x: number; y: number; z: number } = null;
let tileUnderPointer: { x: number; y: number; z: number } = null;

vi.mock('@olympus/renderer', () => ({
    GetRoomEngine: () => ({
        activeRoomId: 7,
        dispatchMouseEvent: (...args: unknown[]) => {
            if (args[3] === 'mousemove' && selectedData && tileUnderPointer) ghostLocation = tileUnderPointer;

            dispatchMouseEvent(...args);
        },
        getSelectedRoomObjectData: () => selectedData,
        getRoomObject: () => (ghostLocation ? { getLocation: () => ghostLocation } : null)
    }),
    MouseEventType: {
        MOUSE_CLICK: 'click',
        DOUBLE_CLICK: 'dblclick',
        MOUSE_DOWN: 'mousedown',
        MOUSE_DOWN_LONG: 'mousedown_long',
        MOUSE_MOVE: 'mousemove',
        MOUSE_UP: 'mouseup'
    },
    RoomObjectOperationType: {
        OBJECT_MOVE: 'OBJECT_MOVE',
        OBJECT_PLACE: 'OBJECT_PLACE'
    },
    TouchEventType: {
        TOUCH_START: 'touchstart',
        TOUCH_MOVE: 'touchmove',
        TOUCH_END: 'touchend',
        TOUCH_CANCEL: 'touchcancel',
        TOUCH_LONG: 'touch_long'
    }
}));

import { DispatchTouchEvent } from './DispatchTouchEvent';

const touch = (type: string, x = 10, y = 20) => {
    const point = { clientX: x, clientY: y };
    const live = type === 'touchend' || type === 'touchcancel' ? [] : [ point ];

    return { type, touches: live, changedTouches: [ point ] } as unknown as TouchEvent;
};

const typesSent = () => dispatchMouseEvent.mock.calls.map(call => call[3]);

const tap = (x = 10, y = 20) => {
    DispatchTouchEvent(touch('touchstart', x, y));
    DispatchTouchEvent(touch('touchend', x, y));
};

const startMoving = (operation = 'OBJECT_MOVE') => {
    selectedData = { id: 42, category: 10, operation };
    ghostLocation = { x: 1, y: 1, z: 0 };
};

const fingerOverTile = (x: number, y: number) => (tileUnderPointer = { x, y, z: 0 });

// The module remembers the last tap: start every test well past the previous one.
let clock = 1_000_000;

describe('DispatchTouchEvent', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(clock += 10_000);
        dispatchMouseEvent.mockClear();
        selectedData = null;
        ghostLocation = null;
        tileUnderPointer = null;
    });

    afterEach(() => vi.useRealTimers());

    it('hovers the landing tile before pressing, so the tile cursor shows up', () => {
        DispatchTouchEvent(touch('touchstart'));
        DispatchTouchEvent(touch('touchmove', 40, 60));

        expect(typesSent()).toEqual([ 'mousemove', 'mousedown', 'mousemove' ]);
        expect(dispatchMouseEvent.mock.calls[0].slice(0, 3)).toEqual([ 1, 10, 20 ]);
        expect(dispatchMouseEvent.mock.calls[2].slice(0, 3)).toEqual([ 1, 40, 60 ]);
    });

    it('lifts the finger as mouseup followed by click, like a mouse button', () => {
        DispatchTouchEvent(touch('touchstart'));
        DispatchTouchEvent(touch('touchmove', 40, 60));
        dispatchMouseEvent.mockClear();

        DispatchTouchEvent(touch('touchend', 40, 60));

        expect(typesSent()).toEqual([ 'mouseup', 'click' ]);
        expect(dispatchMouseEvent.mock.calls[0].slice(1, 3)).toEqual([ 40, 60 ]);
    });

    it('turns two quick still taps into a double click', () => {
        tap();
        vi.advanceTimersByTime(150);
        tap();

        expect(typesSent().filter(type => type !== 'mousemove')).toEqual([ 'mousedown', 'mouseup', 'click', 'mousedown', 'mouseup', 'dblclick' ]);
    });

    it('does not double click when the second tap dragged', () => {
        tap();
        vi.advanceTimersByTime(150);
        DispatchTouchEvent(touch('touchstart'));
        DispatchTouchEvent(touch('touchmove', 40, 60));
        DispatchTouchEvent(touch('touchend', 40, 60));

        expect(typesSent().filter(type => type === 'dblclick')).toEqual([]);
    });

    it('sends a long press as mousedown_long only', () => {
        DispatchTouchEvent(touch('touchstart'), 1, true);

        expect(typesSent()).toEqual([ 'mousedown_long' ]);
    });

    it('ignores a cancelled touch', () => {
        DispatchTouchEvent(touch('touchcancel'));

        expect(typesSent()).toEqual([]);
    });

    describe('while moving or placing a furni', () => {
        it('only previews the furni on a tile the ghost was not on yet', () => {
            startMoving();
            fingerOverTile(5, 5);

            tap();

            expect(typesSent()).toEqual([ 'mousemove', 'mousedown', 'mouseup' ]);
        });

        it('confirms with a second tap on the previewed tile', () => {
            startMoving();
            fingerOverTile(5, 5);
            tap();
            dispatchMouseEvent.mockClear();

            tap();

            expect(typesSent()).toEqual([ 'mousemove', 'mousedown', 'mouseup', 'click' ]);
        });

        it('never turns the confirming tap into a double click', () => {
            startMoving();
            fingerOverTile(5, 5);
            tap();
            vi.advanceTimersByTime(100);
            tap();

            expect(typesSent().filter(type => type === 'dblclick')).toEqual([]);
        });

        it('leaves a dragged ghost where the finger lifted without confirming', () => {
            startMoving();
            fingerOverTile(5, 5);
            DispatchTouchEvent(touch('touchstart'));
            fingerOverTile(8, 8);
            DispatchTouchEvent(touch('touchmove', 40, 60));
            DispatchTouchEvent(touch('touchend', 40, 60));

            expect(typesSent()).toEqual([ 'mousemove', 'mousedown', 'mousemove', 'mouseup' ]);
        });

        it('previews a furni being placed before it exists in the room', () => {
            selectedData = { id: 42, category: 10, operation: 'OBJECT_PLACE' };
            fingerOverTile(5, 5);

            tap();

            expect(typesSent()).toEqual([ 'mousemove', 'mousedown', 'mouseup' ]);
        });

        it('keeps the finger-drag click when no furni is being moved', () => {
            DispatchTouchEvent(touch('touchstart'));
            DispatchTouchEvent(touch('touchmove', 40, 60));
            DispatchTouchEvent(touch('touchend', 40, 60));

            expect(typesSent()).toEqual([ 'mousemove', 'mousedown', 'mousemove', 'mouseup', 'click' ]);
        });
    });
});
