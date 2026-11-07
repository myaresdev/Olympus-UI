const NOTIFICATION_TAG_PREFIX = 'olympus-messenger-';

const notificationApi = (): typeof Notification | null => (typeof Notification === 'undefined' ? null : Notification);

export const requestMessengerNotificationPermission = (): void => {
    const api = notificationApi();

    if (!api || api.permission !== 'default') return;

    void Promise.resolve(api.requestPermission()).catch(() => undefined);
};

export interface MessengerBrowserNotification {
    title: string;
    body: string;
    conversationId: number;
    onClick: () => void;
}

export const showMessengerBrowserNotification = (options: MessengerBrowserNotification): Notification | null => {
    const api = notificationApi();

    if (!api || api.permission !== 'granted') return null;

    const notification = new api(options.title, { body: options.body, tag: `${NOTIFICATION_TAG_PREFIX}${options.conversationId}` });

    notification.onclick = () => {
        window.focus();
        notification.close();
        options.onClick();
    };

    return notification;
};
