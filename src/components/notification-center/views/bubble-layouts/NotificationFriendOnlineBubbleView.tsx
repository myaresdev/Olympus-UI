import { FC } from 'react';
import { NotificationBubbleItem, OpenMessengerChat } from '../../../../api';
import { LayoutAvatarImageView, LayoutNotificationBubbleView, Text } from '../../../../common';

interface NotificationFriendOnlineBubbleViewProps {
    item: NotificationBubbleItem;
    onClose: () => void;
}

export const NotificationFriendOnlineBubbleView: FC<NotificationFriendOnlineBubbleViewProps> = (props) => {
    const { item = null, onClose = null } = props;

    const openMessenger = () => {
        const friendId = Number((item?.linkUrl || '').split('/').pop());

        if (friendId > 0) OpenMessengerChat(friendId);

        onClose();
    };

    return (
        <LayoutNotificationBubbleView alignItems="center" gap={2} classNames={['friend-online-bubble']} onClick={openMessenger} onClose={onClose}>
            <div className="friend-online-bubble__head">
                {item.iconUrl && <LayoutAvatarImageView figure={item.iconUrl} direction={2} headOnly compactHead compactHeadSize={40} />}
            </div>
            <Text wrap variant="white">
                {item.message}
            </Text>
        </LayoutNotificationBubbleView>
    );
};
