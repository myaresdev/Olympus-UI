import { AddLinkEventTracker, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFriends } from '../../hooks';
import { FriendsDockView } from './views/friends-dock/FriendsDockView';
import { NO_DOCK_SHOW, nextDockShow } from './views/friends-dock/friendsDock.helpers';
import { FriendsListView } from './views/friends-list/FriendsListView';
import { FriendsMessengerView } from './views/messenger/FriendsMessengerView';

const FRIEND_BAR_TARGET_IDS = ['toolbar-friend-bar-container-desktop'];

export const FriendsView: FC<{}> = (props) => {
    const { settings = null } = useFriends();
    const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
    const [dockShow, setDockShow] = useState(NO_DOCK_SHOW);

    // Counted here and not in the dock: the dock mounts once the messenger has answered, a link can come before that.
    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const [, action, tab] = url.split('/');

                if (action === 'show') setDockShow((value) => nextDockShow(value, tab));
            },
            eventUrlPrefix: 'friends-dock/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (typeof document === 'undefined') return;

        const resolveTarget = () => {
            for (const id of FRIEND_BAR_TARGET_IDS) {
                const element = document.getElementById(id);

                if (element) {
                    setPortalTarget((previous) => (previous === element ? previous : element));
                    return;
                }
            }

            setPortalTarget(null);
        };

        resolveTarget();

        const observer = new MutationObserver(resolveTarget);

        observer.observe(document.body, { childList: true, subtree: true });

        return () => observer.disconnect();
    }, []);

    if (!settings) return null;

    return (
        <>
            {portalTarget && createPortal(<FriendsDockView show={dockShow} />, portalTarget)}
            <FriendsListView />
            <FriendsMessengerView />
        </>
    );
};
