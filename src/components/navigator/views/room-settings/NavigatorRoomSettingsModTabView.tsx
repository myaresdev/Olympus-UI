import { BannedUserData, BannedUsersFromRoomEvent, RoomBannedUsersComposer, RoomModerationSettings, RoomUnbanUserComposer } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { IRoomData, LocalizeText, SendMessageComposer } from '../../../../api';
import { UserProfileIconView } from '../../../../common';
import { useMessageEvent } from '../../../../hooks';
import { NavigatorRoomSettingsSectionView } from './NavigatorRoomSettingsSectionView';

interface NavigatorRoomSettingsTabViewProps {
    roomData: IRoomData;
    handleChange: (field: string, value: string | number | boolean) => void;
}

export const NavigatorRoomSettingsModTabView: FC<NavigatorRoomSettingsTabViewProps> = (props) => {
    const { roomData = null, handleChange = null } = props;
    const [selectedUserId, setSelectedUserId] = useState<number>(-1);
    const [bannedUsers, setBannedUsers] = useState<BannedUserData[]>([]);

    const unBanUser = (userId: number) => {
        setBannedUsers((prevValue) => {
            const newValue = [...prevValue];

            const index = newValue.findIndex((value) => value.userId === userId);

            if (index >= 0) newValue.splice(index, 1);

            return newValue;
        });

        SendMessageComposer(new RoomUnbanUserComposer(userId, roomData.roomId));

        setSelectedUserId(-1);
    };

    useMessageEvent<BannedUsersFromRoomEvent>(BannedUsersFromRoomEvent, (event) => {
        const parser = event.getParser();

        if (!roomData || roomData.roomId !== parser.roomId) return;

        setBannedUsers(parser.bannedUsers);
    });

    useEffect(() => {
        SendMessageComposer(new RoomBannedUsersComposer(roomData.roomId));
    }, [roomData.roomId]);

    const selectedUser = selectedUserId > 0 ? bannedUsers.find((user) => user.userId === selectedUserId) : null;

    return (
        <div className="nitro-room-settings__columns">
            <NavigatorRoomSettingsSectionView title={`${LocalizeText('navigator.roomsettings.moderation.banned.users')} (${bannedUsers.length})`}>
                <div className="nitro-room-settings__list">
                    {bannedUsers.map((user) => (
                        <button
                            key={user.userId}
                            type="button"
                            className={`nitro-room-settings__list-item${selectedUserId === user.userId ? ' is-selected' : ''}`}
                            onClick={() => setSelectedUserId(user.userId)}
                        >
                            <UserProfileIconView userId={user.userId} />
                            <span>{user.userName}</span>
                        </button>
                    ))}
                </div>
                <button type="button" className="nitro-room-settings__pill" disabled={selectedUserId <= 0} onClick={() => unBanUser(selectedUserId)}>
                    <span>
                        {LocalizeText('navigator.roomsettings.moderation.unban')}
                        {selectedUser ? ` ${selectedUser.userName}` : ''}
                    </span>
                </button>
            </NavigatorRoomSettingsSectionView>
            <NavigatorRoomSettingsSectionView title={LocalizeText('navigator.roomsettings.moderation')}>
                <div className="nitro-room-settings__field">
                    <span className="nitro-room-settings__label">{LocalizeText('navigator.roomsettings.moderation.mute.header')}</span>
                    <select value={roomData.moderationSettings.allowMute} onChange={(event) => handleChange('moderation_mute', event.target.value)}>
                        <option value={RoomModerationSettings.MODERATION_LEVEL_NONE}>{LocalizeText('navigator.roomsettings.moderation.none')}</option>
                        <option value={RoomModerationSettings.MODERATION_LEVEL_USER_WITH_RIGHTS}>
                            {LocalizeText('navigator.roomsettings.moderation.rights')}
                        </option>
                    </select>
                </div>
                <div className="nitro-room-settings__field">
                    <span className="nitro-room-settings__label">{LocalizeText('navigator.roomsettings.moderation.kick.header')}</span>
                    <select value={roomData.moderationSettings.allowKick} onChange={(event) => handleChange('moderation_kick', event.target.value)}>
                        <option value={RoomModerationSettings.MODERATION_LEVEL_NONE}>{LocalizeText('navigator.roomsettings.moderation.none')}</option>
                        <option value={RoomModerationSettings.MODERATION_LEVEL_USER_WITH_RIGHTS}>
                            {LocalizeText('navigator.roomsettings.moderation.rights')}
                        </option>
                        <option value={RoomModerationSettings.MODERATION_LEVEL_ALL}>{LocalizeText('navigator.roomsettings.moderation.all')}</option>
                    </select>
                </div>
                <div className="nitro-room-settings__field">
                    <span className="nitro-room-settings__label">{LocalizeText('navigator.roomsettings.moderation.ban.header')}</span>
                    <select value={roomData.moderationSettings.allowBan} onChange={(event) => handleChange('moderation_ban', event.target.value)}>
                        <option value={RoomModerationSettings.MODERATION_LEVEL_NONE}>{LocalizeText('navigator.roomsettings.moderation.none')}</option>
                        <option value={RoomModerationSettings.MODERATION_LEVEL_USER_WITH_RIGHTS}>
                            {LocalizeText('navigator.roomsettings.moderation.rights')}
                        </option>
                    </select>
                </div>
            </NavigatorRoomSettingsSectionView>
        </div>
    );
};
