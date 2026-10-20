import { CreateLinkEvent } from '@olympus/renderer';
import { FC } from 'react';
import { LocalizeText } from '../../../../../api';
import { useRoomPromote } from '../../../../../hooks';

interface RoomPromoteMyOwnEventWidgetViewProps {
    setIsEditingPromote: (value: boolean) => void;
}

export const RoomPromoteMyOwnEventWidgetView: FC<RoomPromoteMyOwnEventWidgetViewProps> = (props) => {
    const { setIsEditingPromote = null } = props;
    const { setIsExtended } = useRoomPromote();

    const extendPromote = () => {
        setIsExtended(true);
        CreateLinkEvent('catalog/open/room_event');
    };

    return (
        <div className="nitro-room-promote__actions">
            <button type="button" className="ui-pill nitro-room-promote__action" onClick={() => setIsEditingPromote(true)}>
                {LocalizeText('navigator.roominfo.editevent')}
            </button>
            <button type="button" className="ui-pill ui-pill--accent nitro-room-promote__action" onClick={extendPromote}>
                {LocalizeText('roomad.extend.event')}
            </button>
        </div>
    );
};
