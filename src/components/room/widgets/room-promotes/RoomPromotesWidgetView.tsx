import { DesktopViewEvent, GetSessionDataManager } from '@olympus/renderer';
import { FC, useState } from 'react';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { LocalizeText } from '../../../../api';
import { useMessageEvent, useRoomPromote } from '../../../../hooks';
import { RoomPromoteEditWidgetView, RoomPromoteMyOwnEventWidgetView } from './views';

export const RoomPromotesWidgetView: FC<{}> = (props) => {
    const [isEditingPromote, setIsEditingPromote] = useState<boolean>(false);
    const [isOpen, setIsOpen] = useState<boolean>(true);
    const { promoteInformation, setPromoteInformation } = useRoomPromote();

    useMessageEvent<DesktopViewEvent>(DesktopViewEvent, (event) => {
        setPromoteInformation(null);
    });

    if (!promoteInformation || promoteInformation.data.adId === -1) return null;

    const { adId, eventName, eventDescription, ownerAvatarId } = promoteInformation.data;
    const isOwner = GetSessionDataManager().userId === ownerAvatarId;

    return (
        <>
            <div className={`nitro-room-promote pointer-events-auto ${isOpen ? 'is-open' : 'is-closed'}`}>
                <button type="button" className="nitro-room-promote__eyebrow" onClick={() => setIsOpen((value) => !value)}>
                    <span className="nitro-room-promote__title">{LocalizeText('navigator.eventinprogress')}</span>
                    {isOpen ? <FaChevronUp className="nitro-room-promote__toggle" /> : <FaChevronDown className="nitro-room-promote__toggle" />}
                </button>
                {isOpen && (
                    <div className="nitro-room-promote__content">
                        <div className="nitro-room-promote__event">
                            <span className="nitro-room-promote__name">{eventName}</span>
                            {eventDescription && <span className="nitro-room-promote__description">{eventDescription}</span>}
                        </div>
                        {isOwner && <RoomPromoteMyOwnEventWidgetView setIsEditingPromote={setIsEditingPromote} />}
                    </div>
                )}
            </div>
            {isEditingPromote && (
                <RoomPromoteEditWidgetView eventDescription={eventDescription} eventId={adId} eventName={eventName} setIsEditingPromote={setIsEditingPromote} />
            )}
        </>
    );
};
