import { NotificationAlertItem, NotificationAlertType } from '../../../../api';
import { NitroInfoAlertView } from './NitroInfoAlertView';
import { NitroSystemAlertView } from './NitroSystemAlertView';
import { isCommandListAlert } from './commandListing';
import { NotificationCommandListAlertView } from './NotificationCommandListAlertView';
import { NotificationDefaultAlertView } from './NotificationDefaultAlertView';
import { EVENT_ALERT_TYPES, NotificationEventAlertView } from './NotificationEventAlertView';
import { isFurniDataAlert, NotificationFurniDataAlertView } from './NotificationFurniDataAlertView';
import { NotificationSeachAlertView } from './NotificationSearchAlertView';

export const GetAlertLayout = (item: NotificationAlertItem, onClose: () => void) => {
    if (!item) return null;

    const key = item.id;
    const props = { item, onClose, autoCloseSeconds: item.timeoutSeconds };

    if (EVENT_ALERT_TYPES.includes(item.alertType)) return <NotificationEventAlertView key={key} {...props} />;

    switch (item.alertType) {
        case NotificationAlertType.NITRO:
            return <NitroSystemAlertView key={key} {...props} />;
        case NotificationAlertType.NITRO_INFO:
            return <NitroInfoAlertView key={key} {...props} />;
        case NotificationAlertType.SEARCH:
            return <NotificationSeachAlertView key={key} {...props} />;
        default:
            if (isCommandListAlert(item)) return <NotificationCommandListAlertView key={key} {...props} />;
            if (isFurniDataAlert(item)) return <NotificationFurniDataAlertView key={key} {...props} />;

            return <NotificationDefaultAlertView key={key} {...props} />;
    }
};
