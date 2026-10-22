import { GetRoomEngine, MouseEventType, RoomObjectOperationType, TouchEventType } from '@olympus/renderer';

const DOUBLE_TAP_MS = 300;
// Read when first needed: this module is part of the api barrel, and at import time the
// renderer enum can still be mid-initialisation when the two are loaded in a cycle.
const isPreviewOperation = (operation: string): boolean => operation === RoomObjectOperationType.OBJECT_MOVE || operation === RoomObjectOperationType.OBJECT_PLACE;

let didMouseMove = false;
let isPreviewTap = false;
let lastTapAt = 0;
let tapCount = 0;

// The furni being moved or placed is drawn half transparent on the tile under the
// pointer; its location tells which tile that is. Null when nothing is being moved.
const ghostPosition = (): string => {
    const roomEngine = GetRoomEngine();
    const roomId = roomEngine.activeRoomId;
    const selectedData = roomEngine.getSelectedRoomObjectData(roomId);

    if (!selectedData || !isPreviewOperation(selectedData.operation)) return null;

    const roomObject = roomEngine.getRoomObject(roomId, selectedData.id, selectedData.category);

    if (!roomObject) return `${selectedData.id}:none`;

    const { x, y, z } = roomObject.getLocation();

    return `${selectedData.id}:${x},${y},${z}`;
};

export const DispatchTouchEvent = (
    event: TouchEvent,
    canvasId: number = 1,
    longTouch: boolean = false,
    altKey: boolean = false,
    ctrlKey: boolean = false,
    shiftKey: boolean = false
) => {
    let x = 0;
    let y = 0;

    if (event.touches[0]) {
        x = event.touches[0].clientX;
        y = event.touches[0].clientY;
    } else if (event.changedTouches[0]) {
        x = event.changedTouches[0].clientX;
        y = event.changedTouches[0].clientY;
    }

    const dispatch = (type: string) => GetRoomEngine().dispatchMouseEvent(canvasId, x, y, type, altKey, ctrlKey, shiftKey, false);

    if (longTouch) {
        dispatch(MouseEventType.MOUSE_DOWN_LONG);
        return;
    }

    switch (event.type) {
        case TouchEventType.TOUCH_START: {
            didMouseMove = false;

            // A mouse hovers before it presses: hovering is what draws the tile cursor
            // and carries the ghost of a furni being moved. A finger never hovers, so
            // the landing has to stand in for it.
            const ghostBefore = ghostPosition();

            dispatch(MouseEventType.MOUSE_MOVE);

            // Landing on a new tile only previews the furni there; the tap that would
            // confirm comes once the ghost already sits where the finger lands.
            isPreviewTap = (ghostBefore !== null) && (ghostPosition() !== ghostBefore);

            dispatch(MouseEventType.MOUSE_DOWN);
            return;
        }
        case TouchEventType.TOUCH_MOVE:
            didMouseMove = true;
            dispatch(MouseEventType.MOUSE_MOVE);
            return;
        case TouchEventType.TOUCH_END:
            break;
        default:
            return;
    }

    // A mouse lifts with `mouseup` and only then `click`: the room engine pins the
    // camera where a drag left it on the first and swallows the second. A finger
    // lifting must send both or the camera snaps back onto a walking avatar.
    dispatch(MouseEventType.MOUSE_UP);

    // Dragging a furni ghost around leaves it where the finger lifted; the user
    // confirms with a tap on it, not by lifting.
    if (isPreviewTap || (didMouseMove && (ghostPosition() !== null))) {
        isPreviewTap = false;
        lastTapAt = 0;
        tapCount = 0;
        return;
    }

    let clickType = MouseEventType.MOUSE_CLICK;
    const now = Date.now();

    if (lastTapAt) {
        tapCount = 1;

        if (lastTapAt >= now - DOUBLE_TAP_MS) tapCount++;
    }

    lastTapAt = now;

    if (tapCount === 2) {
        if (!didMouseMove) clickType = MouseEventType.DOUBLE_CLICK;

        tapCount = 0;
        lastTapAt = 0;
    }

    dispatch(clickType);
};
