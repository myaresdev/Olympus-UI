import { RoomObjectCategory } from '@olympus/renderer';
import { Dispatch, FC, SetStateAction } from 'react';
import { AvatarInfoUser } from '../../../../../api';
import { ContextMenuView } from '../../context-menu/ContextMenuView';
import { AVATAR_BOX_HEAD_TOP, AvatarBezelMenu, BEZEL_HEIGHT, BEZEL_TAIL_TIP, BEZEL_TOP } from './AvatarBezelMenu';
import { useAvatarOwnMenu } from './useAvatarOwnMenu';

export { MODE_CLUB_DANCES, MODE_EXPRESSIONS, MODE_MORE, MODE_NORMAL, MODE_SIGNS, SIGN_PAGES, SIGNS_PER_PAGE } from './useAvatarOwnMenu';

interface AvatarInfoWidgetOwnAvatarViewProps {
    avatarInfo: AvatarInfoUser;
    isDancing: boolean;
    setIsDecorating: Dispatch<SetStateAction<boolean>>;
    onClose: () => void;
}

/* Air between the tail's tip and the top of the head. */
export const BEZEL_TAIL_GAP = 5;

/* The tail's tip is this far above the wrapper's bottom edge. */
const BEZEL_TAIL_LIFT = BEZEL_TOP + BEZEL_HEIGHT - BEZEL_TAIL_TIP;

/* ContextMenuView's headGap: the wrapper's bottom edge goes below the drawn head
   by the tail's lift, so the tip stops BEZEL_TAIL_GAP above the head. */
export const BEZEL_HEAD_GAP = BEZEL_TAIL_GAP - BEZEL_TAIL_LIFT;

/* Fallback when the avatar texture cannot be read: the same, measured from the
   top of the bounding box instead of the head. */
export const BEZEL_DROP = AVATAR_BOX_HEAD_TOP - BEZEL_TAIL_GAP + BEZEL_TAIL_LIFT;

export const AvatarInfoWidgetOwnAvatarView: FC<AvatarInfoWidgetOwnAvatarViewProps> = (props) => {
    const { avatarInfo = null, isDancing = false, setIsDecorating = null, onClose = null } = props;
    const { mode, items, title, isSubMenu, back, openProfile } = useAvatarOwnMenu(avatarInfo, isDancing, onClose, { decorate: () => setIsDecorating(true) });

    return (
        <ContextMenuView
            category={RoomObjectCategory.UNIT}
            classNames={['bezel-menu']}
            collapsable={false}
            maximumVerticalLeadRatio={0.05}
            objectId={avatarInfo.roomIndex}
            repositionKey={mode}
            showCaretIcon={false}
            headGap={BEZEL_HEAD_GAP}
            tallAvatarOffset={BEZEL_DROP}
            userType={avatarInfo.userType}
            onClose={onClose}
        >
            <AvatarBezelMenu
                key={mode}
                items={items}
                title={title}
                titleVariant={isSubMenu ? 'sub' : 'name'}
                onEscape={() => (isSubMenu ? back() : onClose())}
                onTitleClick={isSubMenu ? back : openProfile}
            />
        </ContextMenuView>
    );
};
