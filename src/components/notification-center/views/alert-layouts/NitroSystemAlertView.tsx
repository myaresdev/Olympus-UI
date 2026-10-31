import { FC } from 'react';
import { LocalizeText, NotificationAlertItem } from '../../../../api';
import { LayoutNotificationAlertView, LayoutNotificationAlertViewProps } from '../../../../common';
import olympusLogo from '../../../../assets/images/notifications/olympus_logo.png';
import { OLYMPUS_CREDITS } from '../../../../credits';

interface NotificationDefaultAlertViewProps extends LayoutNotificationAlertViewProps {
    item: NotificationAlertItem;
}

const OLYMPUS_VERSION = '1.0.0';
const FEATURE_KEYS = ['menu', 'inventory', 'friends', 'wardrobe', 'screen'];

export const NitroSystemAlertView: FC<NotificationDefaultAlertViewProps> = (props) => {
    const { title = 'Olympus', onClose = null, classNames = [], ...rest } = props;

    return (
        <LayoutNotificationAlertView title={title} onClose={onClose} classNames={['nitro-alert-system', 'nitro-olympus-about', ...classNames]} {...rest}>
            <img alt="Olympus" className="nitro-olympus-about__logo" draggable={false} src={olympusLogo} />
            <div className="nitro-olympus-about__head">
                <span className="nitro-olympus-about__title">{OLYMPUS_CREDITS.line}</span>
                <span className="nitro-olympus-about__version">v{OLYMPUS_VERSION}</span>
            </div>
            <p className="nitro-olympus-about__lead">{LocalizeText('olympus.about.lead')}</p>
            <ul className="nitro-olympus-about__features">
                {FEATURE_KEYS.map((key) => (
                    <li key={key} className="nitro-olympus-about__feature">
                        {LocalizeText(`olympus.about.feature.${key}`)}
                    </li>
                ))}
            </ul>
            <p className="nitro-olympus-about__credits">{LocalizeText('olympus.about.credits')}</p>
            <p className="nitro-olympus-about__author">
                {OLYMPUS_CREDITS.product} &copy; <a href={OLYMPUS_CREDITS.authorUrl} rel="noreferrer" target="_blank">{OLYMPUS_CREDITS.author}</a> &middot; <a href={OLYMPUS_CREDITS.orgUrl} rel="noreferrer" target="_blank">{OLYMPUS_CREDITS.org}</a>
            </p>
            <p className="nitro-olympus-about__footer">{LocalizeText('olympus.about.footer')}</p>
        </LayoutNotificationAlertView>
    );
};
