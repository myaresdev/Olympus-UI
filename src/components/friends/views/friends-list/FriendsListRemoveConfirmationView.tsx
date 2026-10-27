import { FC } from 'react';
import { FaUserMinus } from 'react-icons/fa';
import { LocalizeText, MessengerFriend } from '../../../../api';
import { Button, LayoutAvatarImageView, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { dockText } from '../friends-dock/friendsDock.helpers';
import { resolveAvatarFigure } from './resolveAvatarFigure';

interface FriendsRemoveConfirmationViewProps {
    selectedFriendsIds: number[];
    removeFriendsText: string;
    removeSelectedFriends: () => void;
    onCloseClick: () => void;
    /* When the callers know the friends, the card shows their heads instead of a name list. */
    friends?: MessengerFriend[];
}

export const FriendsRemoveConfirmationView: FC<FriendsRemoveConfirmationViewProps> = (props) => {
    const { selectedFriendsIds = null, removeFriendsText = null, removeSelectedFriends = null, onCloseClick = null, friends = null } = props;
    const separatorIndex = removeFriendsText.indexOf(':');
    const removeFriendsLeadText = separatorIndex >= 0 ? removeFriendsText.substring(0, separatorIndex + 1) : removeFriendsText;
    const removeFriendsNamesText = separatorIndex >= 0 ? removeFriendsText.substring(separatorIndex + 1).trimStart() : '';
    const showFriends = !!friends?.length;
    const many = (friends?.length ?? selectedFriendsIds?.length ?? 0) > 1;

    return (
        <NitroCardView className="ui-flat ui-flat--forms nitro-friends-remove-confirmation min-w-0" theme="primary-slim" isResizable={false}>
            <NitroCardHeaderView headerText={dockText('friendlist.removefriendconfirm.title.short', 'Rimuovi amicizia')} onCloseClick={onCloseClick} />
            <NitroCardContentView className="nitro-friends-remove-confirmation-content text-black">
                {showFriends ? (
                    <ul className="nitro-friends-remove-confirmation-friends">
                        {friends.map((friend) => (
                            <li key={friend.id} className="nitro-friends-remove-confirmation-friend">
                                <span className="nitro-friends-remove-confirmation-avatar">
                                    <LayoutAvatarImageView figure={resolveAvatarFigure(friend.figure, friend.gender)} headOnly direction={2} compactHead compactHeadSize={40} compactHeadPadding={0} />
                                </span>
                                <span className="nitro-friends-remove-confirmation-identity">
                                    <strong>{friend.name}</strong>
                                    {friend.motto && <small>{friend.motto}</small>}
                                </span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="nitro-friends-remove-confirmation-text">
                        <div>{removeFriendsLeadText}</div>
                        {removeFriendsNamesText.length > 0 && <div className="nitro-friends-remove-confirmation-names">{removeFriendsNamesText}</div>}
                    </div>
                )}
                <p className="nitro-friends-remove-confirmation-note">
                    {many
                        ? dockText('friendlist.removefriendconfirm.note.many', 'Spariranno dalla tua lista amici e non potrete più scrivervi. Potrai sempre inviare una nuova richiesta.')
                        : dockText('friendlist.removefriendconfirm.note', 'Sparirà dalla tua lista amici e non potrete più scrivervi. Potrai sempre inviare una nuova richiesta.')}
                </p>
                <div className="nitro-friends-remove-confirmation-actions">
                    <Button fullWidth variant="secondary" onClick={onCloseClick}>
                        {LocalizeText('generic.cancel')}
                    </Button>
                    <Button fullWidth disabled={selectedFriendsIds.length === 0} variant="danger" onClick={removeSelectedFriends}>
                        <FaUserMinus />
                        {dockText('friendlist.removefriendconfirm.remove', 'Rimuovi')}
                    </Button>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
