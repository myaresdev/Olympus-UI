import { FC } from 'react';
import { FaLocationArrow, FaPaperPlane, FaRegCommentDots, FaUserMinus } from 'react-icons/fa';
import { GetUserProfile, MessengerFriend, OpenMessengerChat } from '../../../../api';
import { LayoutAvatarImageView } from '../../../../common';
import { useFriendsActions } from '../../../../hooks';
import { resolveAvatarFigure } from '../friends-list/resolveAvatarFigure';
import { dockText } from './friendsDock.helpers';

interface FriendsDockFriendRowProps {
    friend: MessengerFriend;
    onInvite: (friend: MessengerFriend) => void;
    onRemove: (friend: MessengerFriend) => void;
}

export const FriendsDockFriendRow: FC<FriendsDockFriendRowProps> = ({ friend, onInvite, onRemove }) => {
    const { followFriend } = useFriendsActions();
    const canFollow = friend.online && friend.followingAllowed;

    return (
        <li className={`friends-dock__row${friend.online ? ' is-online' : ''}`}>
            <button type="button" className="friends-dock__avatar" title={dockText('friendlist.tip.profile', 'Profilo')} onClick={() => GetUserProfile(friend.id)}>
                <LayoutAvatarImageView figure={resolveAvatarFigure(friend.figure, friend.gender)} headOnly direction={2} compactHead compactHeadSize={40} compactHeadPadding={0} />
                <span className="friends-dock__presence" />
            </button>
            <div className="friends-dock__row-body">
                <span className="friends-dock__name">{friend.name}</span>
                {friend.motto && <span className="friends-dock__motto">{friend.motto}</span>}
            </div>
            <div className="friends-dock__actions">
                <button type="button" className="friends-dock__action" title={dockText('friendlist.tip.chat', 'Messaggio')} onClick={() => OpenMessengerChat(friend.id)}>
                    <FaRegCommentDots />
                </button>
                {friend.online && (
                    <button type="button" className="friends-dock__action" disabled={!canFollow} title={dockText('friendlist.tip.follow', 'Segui')} onClick={() => canFollow && followFriend(friend)}>
                        <FaLocationArrow />
                    </button>
                )}
                {friend.online && (
                    <button type="button" className="friends-dock__action" title={dockText('friendlist.tip.invite', 'Invita')} onClick={() => onInvite(friend)}>
                        <FaPaperPlane />
                    </button>
                )}
                {friend.id > 0 && (
                    <button type="button" className="friends-dock__action friends-dock__action--danger" title={dockText('friendlist.tip.remove', 'Rimuovi amicizia')} onClick={() => onRemove(friend)}>
                        <FaUserMinus />
                    </button>
                )}
            </div>
        </li>
    );
};
