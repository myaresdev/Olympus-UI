import { FC } from 'react';
import { localizeWithFallback } from '../../api';
import { UserSettingsVolumeRow } from './UserSettingsVolumeRow';

interface SoundboardVolumeControlProps {
    value: number;
    onChange: (value: number) => void;
    onCommit: (value: number) => void;
}

export const SoundboardVolumeControl: FC<SoundboardVolumeControlProps> = ({ value, onChange, onCommit }) => {
    const label = localizeWithFallback('widget.memenu.settings.volume.soundboard', 'Soundboard');

    return (
        <UserSettingsVolumeRow
            id="volumeSoundboard"
            label={label}
            maximumLabel={localizeWithFallback('widget.memenu.settings.volume.maximum', 'Maximum volume')}
            muteLabel={localizeWithFallback('widget.memenu.settings.volume.mute', 'Mute')}
            value={value}
            onChange={onChange}
            onCommit={onCommit}
        />
    );
};
