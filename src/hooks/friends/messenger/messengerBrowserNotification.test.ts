/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestMessengerNotificationPermission, showMessengerBrowserNotification } from './messengerBrowserNotification';

class FakeNotification {
    public static permission: NotificationPermission = 'granted';
    public static requestPermission = vi.fn(async () => 'granted' as NotificationPermission);
    public static instances: FakeNotification[] = [];
    public onclick: () => void = null;
    public close = vi.fn();

    constructor(public title: string, public options: NotificationOptions) {
        FakeNotification.instances.push(this);
    }
}

const install = (permission: NotificationPermission) => {
    FakeNotification.permission = permission;
    FakeNotification.instances = [];
    FakeNotification.requestPermission.mockClear();
    vi.stubGlobal('Notification', FakeNotification);
};

describe('messenger browser notifications', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('shows a tagged notification per conversation and focuses the hotel on click', () => {
        install('granted');
        const onClick = vi.fn();
        const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined);

        const notification = showMessengerBrowserNotification({ title: 'Lorenzo', body: 'ciao', conversationId: 7, onClick });

        expect(FakeNotification.instances[0].options).toMatchObject({ body: 'ciao', tag: 'olympus-messenger-7' });
        notification.onclick(new Event('click'));
        expect(focus).toHaveBeenCalled();
        expect(onClick).toHaveBeenCalled();
        expect(FakeNotification.instances[0].close).toHaveBeenCalled();
    });

    it('stays silent without permission and only asks while the choice is still open', () => {
        install('denied');
        expect(showMessengerBrowserNotification({ title: 'x', body: 'y', conversationId: 1, onClick: vi.fn() })).toBeNull();
        requestMessengerNotificationPermission();
        expect(FakeNotification.requestPermission).not.toHaveBeenCalled();

        install('default');
        requestMessengerNotificationPermission();
        expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1);
    });

    it('is a no-op where the Notification API is missing', () => {
        vi.stubGlobal('Notification', undefined);
        expect(() => requestMessengerNotificationPermission()).not.toThrow();
        expect(showMessengerBrowserNotification({ title: 'x', body: 'y', conversationId: 1, onClick: vi.fn() })).toBeNull();
    });
});
