import { ModMessageMessageComposer } from '@olympus/renderer';
import { FC, useState } from 'react';
import { FaEnvelope, FaPaperPlane, FaUser } from 'react-icons/fa';
import { ISelectedUser, LocalizeText, SendMessageComposer } from '../../../../api';
import { DraggableWindowPosition, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useNotification } from '../../../../hooks';

interface ModToolsUserSendMessageViewProps {
    user: ISelectedUser;
    onCloseClick: () => void;
}

export const ModToolsUserSendMessageView: FC<ModToolsUserSendMessageViewProps> = (props) => {
    const { user = null, onCloseClick = null } = props;
    const [message, setMessage] = useState('');
    const { simpleAlert = null } = useNotification();

    if (!user) return null;

    const trimmed = message.trim();
    const canSend = trimmed.length > 0;

    const sendMessage = () => {
        if (!canSend) {
            simpleAlert('Please write a message to user.', null, null, null, 'Error', null);
            return;
        }

        SendMessageComposer(new ModMessageMessageComposer(user.userId, message, -999));
        onCloseClick();
    };

    return (
        <NitroCardView
            className="nitro-mod-tools-user-message nitro-mod-tools-window"
            theme="primary-slim"
            windowPosition={DraggableWindowPosition.TOP_LEFT}
        >
            <NitroCardHeaderView headerText={LocalizeText('modtools.user.message.title')} onCloseClick={() => onCloseClick()} />
            <NitroCardContentView className="nitro-mod-tools__stack" gap={0}>
                {/* Recipient header */}
                <div className="nitro-mod-tools__hero nitro-mod-tools__hero--info">
                    <span className="nitro-mod-tools__hero-icon">
                        <FaEnvelope size={14} />
                    </span>
                    <div className="nitro-mod-tools__hero-copy">
                        <span className="nitro-mod-tools__hero-subtitle">{LocalizeText('modtools.user.message.recipient')}</span>
                        <span className="nitro-mod-tools__hero-title">
                            <FaUser size={11} /> {user.username}
                        </span>
                    </div>
                </div>

                {/* Body */}
                <div className="nitro-mod-tools__field">
                    <label className="nitro-mod-tools__section-title">{LocalizeText('modtools.user.message.label')}</label>
                    <textarea
                        autoFocus
                        className="nitro-mod-tools__textarea--tall"
                        placeholder={LocalizeText('modtools.user.message.placeholder')}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                    />
                    <div className="nitro-mod-tools__note nitro-mod-tools__note--split">
                        <span>
                            {canSend
                                ? LocalizeText('modtools.user.message.chars', ['count'], [trimmed.length.toString()])
                                : LocalizeText('modtools.user.message.empty')}
                        </span>
                    </div>
                </div>

                <button type="button" className="nitro-mod-tools__pill nitro-mod-tools__pill--primary" disabled={!canSend} onClick={sendMessage}>
                    <FaPaperPlane size={12} /> <span>{LocalizeText('modtools.user.message.send')}</span>
                </button>
            </NitroCardContentView>
        </NitroCardView>
    );
};
