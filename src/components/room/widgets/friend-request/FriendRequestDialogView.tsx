import { RoomObjectCategory, RoomObjectType } from '@olympus/renderer';
import { FC } from 'react';
import { FaTimes, FaUserPlus } from 'react-icons/fa';
import { LocalizeText, MessengerRequest } from '../../../../api';
import { Button } from '../../../../common';
import { ContextMenuView } from '../context-menu/ContextMenuView';

/* The tail drawn by .friend-request-bubble::after is this tall; the wrapper's
   bottom edge stops above the head by the tail plus a little air. */
export const FRIEND_REQUEST_TAIL_HEIGHT = 7;
export const FRIEND_REQUEST_HEAD_GAP = FRIEND_REQUEST_TAIL_HEIGHT + 5;

export const FriendRequestDialogView: FC<{
    roomIndex: number;
    request: MessengerRequest;
    hideFriendRequest: (userId: number) => void;
    requestResponse: (requestId: number, flag: boolean) => void;
}> = (props) => {
    const { roomIndex = -1, request = null, hideFriendRequest = null, requestResponse = null } = props;

    return (
        <ContextMenuView
            category={RoomObjectCategory.UNIT}
            classNames={['flat-menu', 'friend-request-bubble']}
            headGap={FRIEND_REQUEST_HEAD_GAP}
            objectId={roomIndex}
            userType={RoomObjectType.USER}
            onClose={() => hideFriendRequest(request.requesterUserId)}
        >
            <div className="friend-request-bubble__header">
                <FaUserPlus className="friend-request-bubble__icon" />
                <span className="friend-request-bubble__title">{LocalizeText('widget.friendrequest.from', ['username'], [request.name])}</span>
                <button type="button" className="friend-request-bubble__close" title={LocalizeText('generic.close')} onClick={() => hideFriendRequest(request.requesterUserId)}>
                    <FaTimes />
                </button>
            </div>
            <div className="friend-request-bubble__actions">
                <Button fullWidth variant="secondary" onClick={() => requestResponse(request.requesterUserId, false)}>
                    {LocalizeText('widget.friendrequest.decline')}
                </Button>
                <Button fullWidth variant="primary" onClick={() => requestResponse(request.requesterUserId, true)}>
                    {LocalizeText('widget.friendrequest.accept')}
                </Button>
            </div>
        </ContextMenuView>
    );
};
