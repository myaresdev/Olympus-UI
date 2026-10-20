import { ChangeEvent, CSSProperties, FC, KeyboardEvent, useEffect, useRef } from 'react';
import { FaVolumeMute, FaVolumeUp } from 'react-icons/fa';

interface UserSettingsVolumeRowProps {
    id: string;
    label: string;
    muteLabel: string;
    maximumLabel: string;
    value: number;
    onChange: (value: number) => void;
    onCommit: (value: number) => void;
}

const COMMIT_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];

export const UserSettingsVolumeRow: FC<UserSettingsVolumeRowProps> = ({ id, label, muteLabel, maximumLabel, value, onChange, onCommit }) => {
    const pendingValueRef = useRef(value);

    useEffect(() => {
        pendingValueRef.current = value;
    }, [value]);

    const changeValue = (event: ChangeEvent<HTMLInputElement>) => {
        const nextValue = Number(event.currentTarget.value);

        pendingValueRef.current = nextValue;
        onChange(nextValue);
    };

    const commitValue = () => onCommit(pendingValueRef.current);

    const commitKeyboardValue = (event: KeyboardEvent<HTMLInputElement>) => {
        if (COMMIT_KEYS.includes(event.key)) commitValue();
    };

    const setDirectValue = (nextValue: number) => {
        pendingValueRef.current = nextValue;
        onChange(nextValue);
        onCommit(nextValue);
    };

    return (
        <div className="nitro-user-settings__volume">
            <div className="nitro-user-settings__volume-head">
                <label className="nitro-user-settings__volume-label" htmlFor={id}>
                    {label}
                </label>
                <span className="nitro-user-settings__volume-value">{Math.round(value)}%</span>
            </div>
            <div className="nitro-user-settings__volume-controls">
                <button aria-label={`${label}: ${muteLabel}`} className="nitro-user-settings__volume-step" onClick={() => setDirectValue(0)} type="button">
                    <FaVolumeMute />
                </button>
                <input
                    aria-label={label}
                    className="nitro-user-settings__range"
                    id={id}
                    max="100"
                    min="0"
                    step="1"
                    style={{ '--range-fill': `${value}%` } as CSSProperties}
                    type="range"
                    value={value}
                    onBlur={commitValue}
                    onChange={changeValue}
                    onKeyUp={commitKeyboardValue}
                    onMouseUp={commitValue}
                    onTouchEnd={commitValue}
                />
                <button aria-label={`${label}: ${maximumLabel}`} className="nitro-user-settings__volume-step" onClick={() => setDirectValue(100)} type="button">
                    <FaVolumeUp />
                </button>
            </div>
        </div>
    );
};
