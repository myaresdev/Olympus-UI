import { RoomObjectCategory } from '@olympus/renderer';
import { FC } from 'react';
import { AvatarInfoUser } from '../../../../../api';
import { ContextMenuView } from '../../context-menu/ContextMenuView';
import { AvatarBezelMenu } from './AvatarBezelMenu';
import { BEZEL_DROP, BEZEL_HEAD_GAP } from './AvatarInfoWidgetOwnAvatarView';
import { useAvatarPeerMenu } from './useAvatarPeerMenu';

interface AvatarInfoWidgetAvatarViewProps {
    avatarInfo: AvatarInfoUser;
    onClose: () => void;
}

export const AvatarInfoWidgetAvatarView: FC<AvatarInfoWidgetAvatarViewProps> = (props) => {
    const { avatarInfo = null, onClose = null } = props;
    const { mode, items, title, isSubMenu, back, openProfile } = useAvatarPeerMenu(avatarInfo, onClose);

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
