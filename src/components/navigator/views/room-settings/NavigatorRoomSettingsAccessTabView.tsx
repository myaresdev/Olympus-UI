import { RoomDataParser } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { IRoomData, LocalizeText } from '../../../../api';
import { NavigatorRoomSettingsSectionView } from './NavigatorRoomSettingsSectionView';

interface NavigatorRoomSettingsTabViewProps {
    roomData: IRoomData;
    handleChange: (field: string, value: string | number | boolean) => void;
}

export const NavigatorRoomSettingsAccessTabView: FC<NavigatorRoomSettingsTabViewProps> = (props) => {
    const { roomData = null, handleChange = null } = props;
    const [password, setPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isTryingPassword, setIsTryingPassword] = useState(false);

    const saveRoomPassword = () => {
        if (!isTryingPassword || password.length <= 0 || confirmPassword.length <= 0 || password !== confirmPassword) return;

        handleChange('password', password);
    };

    useEffect(() => {
        setPassword('');
        setConfirmPassword('');
        setIsTryingPassword(false);
    }, [roomData]);

    const isPasswordMode = isTryingPassword || roomData.lockState === RoomDataParser.PASSWORD_STATE;

    return (
        <>
            <div className="nitro-room-settings__field">
                <span className="nitro-room-settings__caption">{LocalizeText('navigator.roomsettings.roomaccess.caption')}</span>
                <p className="nitro-room-settings__note">{LocalizeText('navigator.roomsettings.roomaccess.info')}</p>
            </div>
            <NavigatorRoomSettingsSectionView title={LocalizeText('navigator.roomsettings.doormode')}>
                <label className="nitro-room-settings__check">
                    <input
                        type="radio"
                        name="lockState"
                        checked={roomData.lockState === RoomDataParser.OPEN_STATE && !isTryingPassword}
                        onChange={() => handleChange('lock_state', RoomDataParser.OPEN_STATE)}
                    />
                    <span>{LocalizeText('navigator.roomsettings.doormode.open')}</span>
                </label>
                <label className="nitro-room-settings__check">
                    <input
                        type="radio"
                        name="lockState"
                        checked={roomData.lockState === RoomDataParser.DOORBELL_STATE && !isTryingPassword}
                        onChange={() => handleChange('lock_state', RoomDataParser.DOORBELL_STATE)}
                    />
                    <span>{LocalizeText('navigator.roomsettings.doormode.doorbell')}</span>
                </label>
                <label className="nitro-room-settings__check">
                    <input
                        type="radio"
                        name="lockState"
                        checked={roomData.lockState === RoomDataParser.INVISIBLE_STATE && !isTryingPassword}
                        onChange={() => handleChange('lock_state', RoomDataParser.INVISIBLE_STATE)}
                    />
                    <span>{LocalizeText('navigator.roomsettings.doormode.invisible')}</span>
                </label>
                <label className="nitro-room-settings__check">
                    <input type="radio" name="lockState" checked={isPasswordMode} onChange={(event) => setIsTryingPassword(event.target.checked)} />
                    <span>{LocalizeText('navigator.roomsettings.doormode.password')}</span>
                </label>
                {isPasswordMode && (
                    <div className="nitro-room-settings__field">
                        <input
                            type="password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            placeholder={LocalizeText('navigator.roomsettings.password')}
                            onFocus={() => setIsTryingPassword(true)}
                        />
                        {isTryingPassword && password.length <= 0 && (
                            <span className="nitro-room-settings__error">{LocalizeText('navigator.roomsettings.passwordismandatory')}</span>
                        )}
                        <input
                            type="password"
                            value={confirmPassword}
                            onChange={(event) => setConfirmPassword(event.target.value)}
                            onBlur={saveRoomPassword}
                            placeholder={LocalizeText('navigator.roomsettings.passwordconfirm')}
                        />
                        {isTryingPassword && password.length > 0 && password !== confirmPassword && (
                            <span className="nitro-room-settings__error">{LocalizeText('navigator.roomsettings.invalidconfirm')}</span>
                        )}
                    </div>
                )}
            </NavigatorRoomSettingsSectionView>
            <NavigatorRoomSettingsSectionView title={LocalizeText('navigator.roomsettings.pets')}>
                <label className="nitro-room-settings__check">
                    <input type="checkbox" checked={roomData.muteAllPets} onChange={(event) => handleChange('mute_all_pets', event.target.checked)} />
                    <span>{LocalizeText('navigator.roomsettings.mute_all_pets')}</span>
                </label>
                <label className="nitro-room-settings__check">
                    <input type="checkbox" checked={roomData.allowPets} onChange={(event) => handleChange('allow_pets', event.target.checked)} />
                    <span>{LocalizeText('navigator.roomsettings.allowpets')}</span>
                </label>
                <label className="nitro-room-settings__check">
                    <input type="checkbox" checked={roomData.allowPetsEat} onChange={(event) => handleChange('allow_pets_eat', event.target.checked)} />
                    <span>{LocalizeText('navigator.roomsettings.allowfoodconsume')}</span>
                </label>
            </NavigatorRoomSettingsSectionView>
        </>
    );
};
