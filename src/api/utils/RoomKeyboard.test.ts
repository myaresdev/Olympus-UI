import { afterEach, describe, expect, it } from 'vitest';
import { isTextFieldSelected, roomKeyboardTaken, takeRoomKeyboard } from './RoomKeyboard';

const press = (key: string, type: 'keydown' | 'keyup' = 'keydown') => {
    const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true });

    (document.activeElement ?? document.body).dispatchEvent(event);

    return event;
};

const field = (value = '', chat = true) => {
    const input = document.createElement('input');

    if (chat) input.className = 'swf-chat-input-field';

    input.value = value;
    document.body.appendChild(input);
    input.focus();

    return input;
};

const releases: (() => void)[] = [];

const take = (keys: string[]) => {
    const release = takeRoomKeyboard((event) => keys.push(event.type + ':' + event.key));

    releases.push(release);

    return release;
};

afterEach(() => {
    for (const release of releases.splice(0)) release();

    document.body.innerHTML = '';
});

describe('room keyboard', () => {
    it('is free until someone takes it and free again once released', () => {
        const keys: string[] = [];

        expect(roomKeyboardTaken()).toBe(false);

        const release = take(keys);

        expect(roomKeyboardTaken()).toBe(true);

        press('w');
        press('w', 'keyup');
        release();
        release();
        press('w');

        expect(roomKeyboardTaken()).toBe(false);
        expect(keys).toEqual(['keydown:w', 'keyup:w']);
    });

    it('lets go of the empty chat bar when it is taken, and leaves a text being written or another field alone', () => {
        const empty = field();

        take([]);

        expect(document.activeElement).not.toBe(empty);

        const search = field('', false);

        take([]);

        expect(document.activeElement).toBe(search);

        const written = field('ciao');

        take([]);

        expect(document.activeElement).toBe(written);
    });

    it('leaves the keys pressed in a selected field to the field, but hears every key let go', () => {
        const keys: string[] = [];

        take(keys);
        field();

        expect(isTextFieldSelected()).toBe(true);

        press('w');
        press('w', 'keyup');

        expect(keys).toEqual(['keyup:w']);
    });

    it('gives the keys to the last one that took it, then back to the one before', () => {
        const first: string[] = [];
        const second: string[] = [];

        take(first);

        const release = take(second);

        press('a');
        release();
        press('d');

        expect(second).toEqual(['keydown:a']);
        expect(first).toEqual(['keydown:d']);
        expect(roomKeyboardTaken()).toBe(true);
    });

    it('hears a key before a listener that stops it on the way down', () => {
        const keys: string[] = [];
        const stop = (event: Event) => event.stopPropagation();

        document.addEventListener('keydown', stop, true);
        take(keys);
        press('ArrowUp');
        document.removeEventListener('keydown', stop, true);

        expect(keys).toEqual(['keydown:ArrowUp']);
    });
});
