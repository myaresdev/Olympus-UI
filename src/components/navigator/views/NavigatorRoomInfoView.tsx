import {
    CreateLinkEvent,
    GetCustomRoomFilterMessageComposer,
    GetGuestRoomMessageComposer,
    GetSessionDataManager,
    NavigatorSearchComposer,
    RemoveOwnRoomRightsRoomMessageComposer,
    RoomControllerLevel,
    RoomMuteComposer,
    RoomSettingsComposer,
    ToggleStaffPickMessageComposer,
    UpdateHomeRoomMessageComposer
} from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaCamera, FaCog, FaFilter, FaFlag, FaHome, FaLink, FaRegStar, FaStar, FaThumbtack, FaTrophy, FaUserMinus, FaVectorSquare, FaVolumeMute, FaVolumeUp } from 'react-icons/fa';
import { DispatchUiEvent, GetGroupInformation, LocalizeText, localizeWithFallback, ReportType, SendMessageComposer } from '../../../api';
import roomInfoLogo from '../../../assets/images/toolbar/icons/rooms.png';
import { LayoutBadgeImageView, LayoutRoomThumbnailView, NitroCardContentView, NitroCardHeaderView, NitroCardView, UserProfileIconView } from '../../../common';
import { RoomWidgetThumbnailEvent } from '../../../events';
import { useHasPermission, useHelp, useNavigatorData, useNavigatorFavourite, useRoom } from '../../../hooks';
import { classNames } from '../../../layout';

export interface NavigatorRoomInfoViewProps {
    onCloseClick: () => void;
}

export const NavigatorRoomInfoView: FC<NavigatorRoomInfoViewProps> = (props) => {
    const { onCloseClick = null } = props;
    const [isRoomPicked, setIsRoomPicked] = useState(false);
    const [isRoomMuted, setIsRoomMuted] = useState(false);
    const { report = null } = useHelp();
    const { navigatorData } = useNavigatorData();
    const { roomSession = null } = useRoom();
    const canManageAnyRoom = useHasPermission('acc_anyroomowner');
    const canStaffPick = useHasPermission('acc_staff_pick');

    const enteredRoomId = navigatorData?.enteredGuestRoom?.roomId ?? 0;
    const { isFavourite: isRoomInFavouritesList, toggle: toggleFavourite } = useNavigatorFavourite(enteredRoomId);

    useEffect(() => {
        if (!enteredRoomId) return;
        SendMessageComposer(new GetGuestRoomMessageComposer(enteredRoomId, false, false));
    }, [enteredRoomId]);

    const hasPermission = (permission: string) => {
        if (!navigatorData?.enteredGuestRoom) return false;

        switch (permission) {
            case 'settings':
                return GetSessionDataManager().userId === navigatorData.enteredGuestRoom.ownerId || canManageAnyRoom;
            case 'staff_pick':
                return canStaffPick;
            case 'floor':
                return roomSession?.controllerLevel >= RoomControllerLevel.GUEST;
            case 'guest':
                return roomSession?.controllerLevel === RoomControllerLevel.GUEST;
            default:
                return false;
        }
    };

    const processAction = (action: string, value?: string) => {
        if (!navigatorData?.enteredGuestRoom) return;

        const roomId = navigatorData.enteredGuestRoom.roomId;

        switch (action) {
            case 'set_home_room': {
                let newRoomId = -1;
                if (navigatorData.homeRoomId !== roomId) newRoomId = roomId;
                if (newRoomId > 0) SendMessageComposer(new UpdateHomeRoomMessageComposer(newRoomId));
                return;
            }
            case 'navigator_search_tag':
                CreateLinkEvent(`navigator/search/${value}`);
                SendMessageComposer(new NavigatorSearchComposer('hotel_view', `tag:${value}`));
                return;
            case 'open_room_thumbnail_camera':
                DispatchUiEvent(new RoomWidgetThumbnailEvent(RoomWidgetThumbnailEvent.TOGGLE_THUMBNAIL));
                return;
            case 'open_group_info':
                GetGroupInformation(navigatorData.enteredGuestRoom.habboGroupId);
                return;
            case 'toggle_room_link':
                CreateLinkEvent('navigator/toggle-room-link');
                return;
            case 'open_room_settings':
                SendMessageComposer(new RoomSettingsComposer(roomId));
                return;
            case 'toggle_pick':
                setIsRoomPicked((prev) => !prev);
                SendMessageComposer(new ToggleStaffPickMessageComposer(roomId));
                SendMessageComposer(new GetGuestRoomMessageComposer(roomId, false, false));
                return;
            case 'toggle_mute':
                setIsRoomMuted((prev) => !prev);
                SendMessageComposer(new RoomMuteComposer());
                SendMessageComposer(new GetGuestRoomMessageComposer(roomId, false, false));
                return;
            case 'room_filter':
                SendMessageComposer(new GetCustomRoomFilterMessageComposer(roomId));
                return;
            case 'open_floorplan_editor':
                CreateLinkEvent('floor-editor/toggle');
                return;
            case 'report_room':
                report(ReportType.ROOM, { roomId, roomName: navigatorData.enteredGuestRoom.roomName });
                return;
            case 'room_favourite':
                toggleFavourite();
                SendMessageComposer(new GetGuestRoomMessageComposer(roomId, false, false));
                return;
            case 'remove_rights':
                SendMessageComposer(new RemoveOwnRoomRightsRoomMessageComposer(roomId));
                return;
            case 'close':
                onCloseClick();
                return;
        }
    };

    useEffect(() => {
        if (!navigatorData) return;
        setIsRoomPicked(navigatorData.currentRoomIsStaffPick);
        if (navigatorData.enteredGuestRoom) setIsRoomMuted(navigatorData.enteredGuestRoom.allInRoomMuted);
    }, [navigatorData]);

    if (!navigatorData?.enteredGuestRoom) return null;

    const room = navigatorData.enteredGuestRoom;
    const isOwner = GetSessionDataManager().userId === room.ownerId;
    const isHomeRoom = navigatorData.homeRoomId === room.roomId;

    return (
        <NitroCardView className="nitro-room-info min-w-0 w-[500px]" isResizable={false}>
            <NitroCardHeaderView headerText="" onCloseClick={() => processAction('close')}>
                <div className="nitro-room-info__brand">
                    <div className="nitro-room-info__brand-icon">
                        <img alt="" draggable={false} src={roomInfoLogo} />
                    </div>
                    <div className="nitro-room-info__brand-copy">
                        <span className="nitro-room-info__brand-title">{LocalizeText('navigator.roomsettings.roominfo')}</span>
                        <span className="nitro-room-info__brand-subtitle">{room.roomName}</span>
                    </div>
                </div>
            </NitroCardHeaderView>
            <NitroCardContentView className="nitro-room-info__content" overflow="auto">
                <div className="nitro-room-info__body">
                    <div className="nitro-room-info__gallery">
                        <LayoutRoomThumbnailView className="nitro-room-info__thumbnail" customUrl={room.officialRoomPicRef} roomId={room.roomId} />
                        {hasPermission('settings') && (
                            <button
                                type="button"
                                className="nitro-room-info__camera"
                                aria-label={LocalizeText('navigator.thumbnail.camera.title')}
                                title={localizeWithFallback('tooltip.navigator.room.info.add.thumbnail', LocalizeText('navigator.thumbnail.camera.title'))}
                                onClick={() => processAction('open_room_thumbnail_camera')}
                            >
                                <FaCamera />
                                <span>{localizeWithFallback('navigator.roominfo.camera.button', 'Scatta una foto')}</span>
                            </button>
                        )}
                    </div>
                    <div className="nitro-room-info__summary">
                        <div className="nitro-room-info__heading">
                            <span className="nitro-room-info__name" title={room.roomName}>{room.roomName}</span>
                            {!isOwner && (
                                <button
                                    type="button"
                                    className={classNames('nitro-room-info__toggle', isRoomInFavouritesList && 'is-on')}
                                    aria-pressed={isRoomInFavouritesList}
                                    title={LocalizeText('navigator.room.popup.room.info.favorite')}
                                    onClick={() => processAction('room_favourite')}
                                >
                                    {isRoomInFavouritesList ? <FaStar /> : <FaRegStar />}
                                </button>
                            )}
                            <button
                                type="button"
                                className={classNames('nitro-room-info__toggle nitro-room-info__home', isHomeRoom && 'is-on is-home')}
                                aria-pressed={isHomeRoom}
                                title={LocalizeText('navigator.room.popup.room.info.home')}
                                onClick={() => processAction('set_home_room')}
                            >
                                <FaHome />
                            </button>
                        </div>
                        <div className="nitro-room-info__facts">
                            {room.showOwner && (
                                <div className="nitro-room-info__chip">
                                    <div className="nitro-room-info__chip-copy">
                                        <span className="nitro-room-info__chip-label">{LocalizeText('navigator.roomownercaption')}</span>
                                        <span className="nitro-room-info__chip-value">
                                            <UserProfileIconView userId={room.ownerId} />
                                            {room.ownerName}
                                        </span>
                                    </div>
                                </div>
                            )}
                            <div className="nitro-room-info__chip">
                                <FaTrophy className="nitro-room-info__chip-icon" />
                                <div className="nitro-room-info__chip-copy">
                                    <span className="nitro-room-info__chip-label">{LocalizeText('navigator.roomrating')}</span>
                                    <span className="nitro-room-info__chip-value">{navigatorData.currentRoomRating}</span>
                                </div>
                            </div>
                        </div>
                        {room.description && <p className="nitro-room-info__description">{room.description}</p>}
                    </div>
                </div>
                <div className="nitro-room-info__links">
                    {room.habboGroupId > 0 && (
                        <button type="button" className="nitro-room-info__chip nitro-room-info__chip--wide" onClick={() => processAction('open_group_info')}>
                            <LayoutBadgeImageView badgeCode={room.groupBadgeCode} isGroup={true} />
                            <span className="nitro-room-info__chip-value">{LocalizeText('navigator.guildbase', ['groupName'], [room.groupName])}</span>
                        </button>
                    )}
                    <button type="button" className="nitro-room-info__chip nitro-room-info__chip--wide" onClick={() => processAction('toggle_room_link')}>
                        <FaLink className="nitro-room-info__chip-icon" />
                        <span className="nitro-room-info__chip-value">{LocalizeText('navigator.embed.caption')}</span>
                    </button>
                    {hasPermission('guest') && (
                        <button type="button" className="nitro-room-info__chip nitro-room-info__chip--wide" onClick={() => processAction('remove_rights')}>
                            <FaUserMinus className="nitro-room-info__chip-icon" />
                            <span className="nitro-room-info__chip-value">{LocalizeText('navigator.roominfo.removerights.tooltip')}</span>
                        </button>
                    )}
                </div>
                <div className="nitro-room-info__actions">
                    {hasPermission('settings') && (
                        <button type="button" className="nitro-room-info__action" onClick={() => processAction('open_room_settings')}>
                            <FaCog />
                            <span>{LocalizeText('navigator.roomsettings')}</span>
                        </button>
                    )}
                    {hasPermission('settings') && (
                        <button type="button" className="nitro-room-info__action" onClick={() => processAction('room_filter')}>
                            <FaFilter />
                            <span>{LocalizeText('navigator.roomsettings.roomfilter')}</span>
                        </button>
                    )}
                    {(hasPermission('settings') || hasPermission('floor')) && (
                        <button type="button" className="nitro-room-info__action" onClick={() => processAction('open_floorplan_editor')}>
                            <FaVectorSquare />
                            <span>{LocalizeText('open.floor.plan.editor')}</span>
                        </button>
                    )}
                    {hasPermission('staff_pick') && (
                        <button type="button" className="nitro-room-info__action nitro-room-info__action--wide" onClick={() => processAction('toggle_pick')}>
                            <FaThumbtack />
                            <span>{LocalizeText(isRoomPicked ? 'navigator.staffpicks.unpick' : 'navigator.staffpicks.pick')}</span>
                        </button>
                    )}
                    {hasPermission('settings') && (
                        <button type="button" className="nitro-room-info__action" onClick={() => processAction('toggle_mute')}>
                            {isRoomMuted ? <FaVolumeUp /> : <FaVolumeMute />}
                            <span>{LocalizeText(isRoomMuted ? 'navigator.muteall_on' : 'navigator.muteall_off')}</span>
                        </button>
                    )}
                    <button type="button" className="nitro-room-info__action nitro-room-info__action--wide nitro-room-info__action--danger" onClick={() => processAction('report_room')}>
                        <FaFlag />
                        <span>{LocalizeText('help.emergency.main.report.room')}</span>
                    </button>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
