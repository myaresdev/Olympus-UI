import { AddLinkEventTracker, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { SetupView } from './SetupView';

/** The hotel setup over the running client, opened from the Settings pill; link `hotel-setup/show|hide|toggle`. */
export const SetupReopenView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prev) => !prev);
                        return;
                }
            },
            eventUrlPrefix: 'hotel-setup/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    if (!isVisible) return null;

    return <SetupView reopened onClose={() => setIsVisible(false)} />;
};
