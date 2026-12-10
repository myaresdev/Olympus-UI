/**
 * The room's keyboard, lent to one listener at a time: a vehicle being driven, a minigame.
 *
 * In a room every key normally goes to the chat bar, which selects itself on the first one, and
 * the arrows may walk the avatar. While the keyboard is taken neither happens: keys pressed with
 * no text field selected go to the listener, and the chat bar is written in only after it has
 * been selected (a click, or Enter); it lets go again when the message is sent or with Escape.
 * The chat bar and the arrow walk ask roomKeyboardTaken() and stand aside themselves, so no other
 * shortcut of the client is cut off.
 */
export type RoomKeyboardListener = (event: KeyboardEvent) => void;

const takers: RoomKeyboardListener[] = [];

/** Whether the keys now go into a field the user selected. */
export const isTextFieldSelected = (): boolean => {
    const element = document.activeElement;

    if (!element) return false;

    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return true;

    return element instanceof HTMLElement && !!element.isContentEditable;
};

const deliver = (event: KeyboardEvent) => {
    const taker = takers[takers.length - 1];

    if (!taker) return;

    // a key let go always counts: it may have been pressed before the field was selected
    if (event.type === 'keydown' && isTextFieldSelected()) return;

    taker(event);
};

export const roomKeyboardTaken = (): boolean => takers.length > 0;

/**
 * Lends the keyboard to the listener, which gets the keydown and keyup events, until the returned
 * function is called. The last one to take it is the one that listens.
 */
export const takeRoomKeyboard = (listener: RoomKeyboardListener): (() => void) => {
    if (!takers.length) {
        window.addEventListener('keydown', deliver, true);
        window.addEventListener('keyup', deliver, true);
    }

    takers.push(listener);

    // the chat bar keeps the focus after a message: empty, it is not being written in
    const element = document.activeElement;

    if (element instanceof HTMLInputElement && element.classList.contains('swf-chat-input-field') && !element.value) element.blur();

    let released = false;

    return () => {
        if (released) return;

        released = true;
        takers.splice(takers.lastIndexOf(listener), 1);

        if (!takers.length) {
            window.removeEventListener('keydown', deliver, true);
            window.removeEventListener('keyup', deliver, true);
        }
    };
};
