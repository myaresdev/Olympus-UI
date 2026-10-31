import { FC } from 'react';
import { localizeWithFallback } from '../../../../api';
import { IconType } from 'react-icons';
import { FaBullhorn, FaRegCommentDots, FaVolumeDown } from 'react-icons/fa';
import { CHAT_MODE_LABELS, CHAT_MODES, ChatMode } from './chatMode.helpers';

/* Under 640px the bar has no room for three words: the icon stands for the label. */
const CHAT_MODE_ICONS: Record<ChatMode, IconType> = {
    speak: FaRegCommentDots,
    whisper: FaVolumeDown,
    shout: FaBullhorn
};

interface ChatInputModeSwitchProps {
    mode: ChatMode;
    onChange: (mode: ChatMode) => void;
}

// Plain <button>s, not the shared Button: its `rounded-none!` utility sits in
// @layer and would beat the pill radius (see FlatChrome.css).
export const ChatInputModeSwitch: FC<ChatInputModeSwitchProps> = (props) => {
    const { mode, onChange } = props;

    return (
        <div className="swf-chat-mode" role="radiogroup" aria-label={localizeWithFallback('chat.input.mode.aria', 'Modo della chat')}>
            {CHAT_MODES.map((candidate) => {
                const Icon = CHAT_MODE_ICONS[candidate];
                const label = localizeWithFallback(`chat.input.mode.${candidate}`, CHAT_MODE_LABELS[candidate]);

                return (
                    <button
                        key={candidate}
                        type="button"
                        role="radio"
                        aria-checked={mode === candidate}
                        aria-label={label}
                        title={label}
                        className={`swf-chat-mode-option ${mode === candidate ? 'is-active' : ''}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => onChange(candidate)}
                    >
                        <Icon className="swf-chat-mode-icon" aria-hidden />
                        <span className="swf-chat-mode-label">{label}</span>
                    </button>
                );
            })}
        </div>
    );
};
