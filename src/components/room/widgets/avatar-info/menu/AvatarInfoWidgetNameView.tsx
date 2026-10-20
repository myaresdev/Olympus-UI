import { GetSessionDataManager } from '@olympus/renderer';
import { FC, useMemo } from 'react';
import { AvatarInfoName, MessengerFriend, SanitizeHtml } from '../../../../../api';
import { ContextMenuView } from '../../context-menu/ContextMenuView';
import { AVATAR_BOX_HEAD_TOP } from './AvatarBezelMenu';

/* Air between the pill and the top of the drawn head. */
export const NAME_BUBBLE_GAP = 6;
/* Fallback when the avatar texture cannot be read: the pill's bottom edge this
   far below the top of the bounding box, i.e. NAME_BUBBLE_GAP above a bare head. */
export const NAME_BUBBLE_DROP = AVATAR_BOX_HEAD_TOP - NAME_BUBBLE_GAP;

interface AvatarInfoWidgetNameViewProps {
    nameInfo: AvatarInfoName;
    onClose: () => void;
}

export const AvatarInfoWidgetNameView: FC<AvatarInfoWidgetNameViewProps> = (props) => {
    const { nameInfo = null, onClose = null } = props;

    const getClassNames = useMemo(() => {
        const newClassNames: string[] = ['name-only'];

        if (nameInfo.isFriend) newClassNames.push('is-friend');

        return newClassNames;
    }, [nameInfo]);

    const relationIconClass = useMemo(() => {
        switch (nameInfo.relationshipStatus) {
            case MessengerFriend.RELATIONSHIP_HEART:
                return 'icon-heart';
            case MessengerFriend.RELATIONSHIP_SMILE:
                return 'icon-smile';
            case MessengerFriend.RELATIONSHIP_BOBBA:
                return 'icon-bobba';
            default:
                return null;
        }
    }, [nameInfo]);

    return (
        <ContextMenuView
            category={nameInfo.category}
            classNames={getClassNames}
            fades={nameInfo.id !== GetSessionDataManager().userId}
            objectId={nameInfo.roomIndex}
            headGap={NAME_BUBBLE_GAP}
            tallAvatarOffset={NAME_BUBBLE_DROP}
            userType={nameInfo.userType}
            onClose={onClose}
        >
            <div className="flex items-center justify-center gap-1">
                {relationIconClass && <div className={`nitro-friends-spritesheet ${relationIconClass}`} />}
                <div className="text-shadow" dangerouslySetInnerHTML={{ __html: SanitizeHtml(`${nameInfo.name}`) }}></div>
            </div>
        </ContextMenuView>
    );
};
