import { GetSessionDataManager, RoomDataParser } from '@olympus/renderer';
import { FC, KeyboardEvent, MouseEvent } from 'react';
import { FaBell, FaEyeSlash, FaLock, FaUsers } from 'react-icons/fa';
import { CreateRoomSession, DoorStateType, LocalizeText, localizeWithFallback, TryVisitRoom } from '../../../../api';
import { LayoutBadgeImageView, LayoutRoomThumbnailView } from '../../../../common';
import { useDoorState, useNavigatorRoomInfoPopupStore } from '../../../../hooks';
import { NavigatorSearchResultItemInfoView } from './NavigatorSearchResultItemInfoView';
import { NavigatorUserCountView } from './NavigatorUserCountView';

export interface NavigatorSearchResultItemViewProps {
    roomData: RoomDataParser;
    thumbnail?: boolean;
    eventTitle?: boolean;
    stripe?: boolean;
}

const DoorIcon: FC<{ doorMode: number }> = ({ doorMode }) => {
    if (doorMode === RoomDataParser.DOORBELL_STATE) return <FaBell title={LocalizeText('navigator.roomsettings.doormode.doorbell')} />;
    if (doorMode === RoomDataParser.PASSWORD_STATE) return <FaLock title={LocalizeText('navigator.roomsettings.doormode.password')} />;
    if (doorMode === RoomDataParser.INVISIBLE_STATE) return <FaEyeSlash title={LocalizeText('navigator.roomsettings.doormode.invisible')} />;

    return null;
};

export const NavigatorSearchResultItemView: FC<NavigatorSearchResultItemViewProps> = (props) => {
    const { roomData = null, thumbnail = false, eventTitle = false, stripe = false } = props;
    const { setSnapshot: setDoorData } = useDoorState();
    const isEvent = eventTitle && !!roomData.roomAdName;
    const title = isEvent ? roomData.roomAdName : roomData.roomName;

    const visitRoom = (event: MouseEvent) => {
        event.stopPropagation();
        if (roomData.ownerId !== GetSessionDataManager().userId) {
            if (roomData.habboGroupId !== 0) {
                TryVisitRoom(roomData.roomId);
                return;
            }

            switch (roomData.doorMode) {
                case RoomDataParser.DOORBELL_STATE:
                    setDoorData((prevValue) => {
                        const newValue = { ...prevValue };
                        newValue.roomInfo = roomData;
                        newValue.state = DoorStateType.START_DOORBELL;
                        return newValue;
                    });
                    return;
                case RoomDataParser.PASSWORD_STATE:
                    setDoorData((prevValue) => {
                        const newValue = { ...prevValue };
                        newValue.roomInfo = roomData;
                        newValue.state = DoorStateType.START_PASSWORD;
                        return newValue;
                    });
                    return;
            }
        }

        CreateRoomSession(roomData.roomId);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
        // The info button inside the row has its own keys; only the row itself visits the room.
        if (event.target !== event.currentTarget) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;

        event.preventDefault();
        visitRoom(event as unknown as MouseEvent);
    };

    const retargetPopup = (event: MouseEvent<HTMLElement>) => {
        useNavigatorRoomInfoPopupStore.getState().retargetIfVisible(roomData, thumbnail ? 'tile' : 'row', event.currentTarget.getBoundingClientRect());
    };

    const eventLabel = localizeWithFallback('navigator.tile.event', 'EVENT');

    if (thumbnail)
        return (
            <div
                role="button"
                tabIndex={0}
                aria-label={title}
                className={`nitro-navigator-tile${stripe ? ' is-stripe' : ''}`}
                onClick={visitRoom}
                onKeyDown={handleKeyDown}
                onMouseEnter={retargetPopup}
            >
                <LayoutRoomThumbnailView className="nitro-navigator-tile-thumb" customUrl={roomData.officialRoomPicRef} roomId={roomData.roomId} smooth={true}>
                    {roomData.habboGroupId > 0 && (
                        <LayoutBadgeImageView badgeCode={roomData.groupBadgeCode} className="nitro-navigator-tile-badge" isGroup={true} />
                    )}
                    {isEvent && <span className="nitro-navigator-tile-event">{eventLabel}</span>}
                    {roomData.doorMode !== RoomDataParser.OPEN_STATE && (
                        <i className="nitro-navigator-tile-door">
                            <DoorIcon doorMode={roomData.doorMode} />
                        </i>
                    )}
                </LayoutRoomThumbnailView>
                <div className="nitro-navigator-tile-name">
                    <span>{title}</span>
                </div>
                <div className="nitro-navigator-tile-meta">
                    <NavigatorUserCountView userCount={roomData.userCount} maxUserCount={roomData.maxUserCount} />
                    <NavigatorSearchResultItemInfoView roomData={roomData} thumbnail={true} />
                </div>
            </div>
        );

    return (
        <div
            role="button"
            tabIndex={0}
            aria-label={title}
            className={`nitro-navigator-row${stripe ? ' is-stripe' : ''}`}
            onClick={visitRoom}
            onKeyDown={handleKeyDown}
            onMouseEnter={retargetPopup}
        >
            <NavigatorUserCountView userCount={roomData.userCount} maxUserCount={roomData.maxUserCount} />
            <span className="nitro-navigator-row-name">{title}</span>
            {isEvent && <span className="nitro-navigator-row-event">{eventLabel}</span>}
            {roomData.doorMode !== RoomDataParser.OPEN_STATE && (
                <i className="nitro-navigator-row-door">
                    <DoorIcon doorMode={roomData.doorMode} />
                </i>
            )}
            {roomData.habboGroupId > 0 && (
                <i className="nitro-navigator-row-group" title={roomData.groupName}>
                    <FaUsers />
                </i>
            )}
            <NavigatorSearchResultItemInfoView roomData={roomData} />
        </div>
    );
};
