import { beforeEach, describe, expect, it } from 'vitest';
import { closePearPhone, getPearPhoneApp, openPearPhoneApp, PEAR_PHONE_WINDOW_KEY, usePearPhoneStore } from './pearPhone';

describe('pear phone store', () => {
    beforeEach(() => closePearPhone());

    it('starts put away and shares one window key between the apps', () => {
        expect(getPearPhoneApp()).toBe('none');
        expect(PEAR_PHONE_WINDOW_KEY).toBe('pear-phone');
    });

    it('runs one app at a time: opening the messenger replaces the camera', () => {
        openPearPhoneApp('camera');
        openPearPhoneApp('messenger');

        expect(getPearPhoneApp()).toBe('messenger');
    });

    it('goes back to the launcher and can be put away', () => {
        openPearPhoneApp('camera');
        openPearPhoneApp('home');
        expect(usePearPhoneStore.getState().app).toBe('home');

        closePearPhone();
        expect(getPearPhoneApp()).toBe('none');
    });
});
