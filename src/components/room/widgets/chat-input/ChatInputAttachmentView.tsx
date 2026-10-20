import * as Popover from '@radix-ui/react-popover';
import { SaveVoiceMessageComposer, SendChatGifComposer } from '@olympus/renderer';
import { FC, useCallback, useState } from 'react';
import { GetConfigurationValue, localizeWithFallback, SendMessageComposer } from '../../../../api';
import { ChatGifPickerView } from './ChatGifPickerView';
import { ChatInputBubbleTail } from './ChatInputBubbleTail';
import { ChatInputVoiceRecorderView } from './ChatInputVoiceRecorderView';
import { KlipyGif, MAX_VOICE_BYTES } from './chatAttachment.helpers';

type AttachmentPanel = 'none' | 'voice' | 'gif';

interface ChatInputAttachmentViewProps {
    chatStyleId: number;
}

const canRecord = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

export const ChatInputAttachmentView: FC<ChatInputAttachmentViewProps> = ({ chatStyleId }) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const [panel, setPanel] = useState<AttachmentPanel>('none');
    const [notice, setNotice] = useState<string>('');
    const gifEnabled = !!GetConfigurationValue<string>('klipy.app.key', '');
    const voiceEnabled = !!GetConfigurationValue<string>('chat.attachments.voice.url', '');

    const openPanel = (next: AttachmentPanel) => {
        setMenuOpen(false);
        setNotice('');
        setPanel(next);
    };

    const closePanel = useCallback(() => setPanel('none'), []);

    const sendGif = useCallback(
        (gif: KlipyGif) => {
            SendMessageComposer(new SendChatGifComposer(gif.sendUrl, chatStyleId));
            setPanel('none');
        },
        [chatStyleId]
    );

    const sendVoice = useCallback(
        async (recording: Blob) => {
            if (recording.size > MAX_VOICE_BYTES) {
                setNotice(localizeWithFallback('chat.attachments.voice.toolarge', 'Il vocale è troppo pesante, registrane uno più corto.'));
                return;
            }

            SendMessageComposer(new SaveVoiceMessageComposer(chatStyleId, await recording.arrayBuffer()));
            setPanel('none');
        },
        [chatStyleId]
    );

    return (
        <>
            <Popover.Root open={menuOpen} onOpenChange={setMenuOpen}>
                <Popover.Trigger asChild>
                    <button
                        type="button"
                        className="swf-chat-attach-trigger cursor-pointer select-none"
                        aria-label={localizeWithFallback('chat.attachments.title', 'Aggiungi al messaggio')}
                        title={localizeWithFallback('chat.attachments.title', 'Aggiungi al messaggio')}
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
                            <path d="M12 5v14M5 12h14" />
                        </svg>
                    </button>
                </Popover.Trigger>
                <Popover.Portal>
                    <Popover.Content
                        className="swf-chat-bubble swf-chat-attach-menu is-align-end"
                        side="top"
                        align="end"
                        sideOffset={10}
                        collisionPadding={12}
                        arrowPadding={16}
                    >
                        <span className="swf-chat-attach-menu-title">{localizeWithFallback('chat.attachments.title', 'Aggiungi al messaggio')}</span>
                        <button type="button" className="swf-chat-attach-item" disabled={!voiceEnabled || !canRecord()} onClick={() => openPanel('voice')}>
                            <span className="swf-chat-attach-item-icon" aria-hidden>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="9" y="3" width="6" height="12" rx="3" />
                                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
                                </svg>
                            </span>
                            <span className="swf-chat-attach-item-copy">
                                <span className="swf-chat-attach-item-title">{localizeWithFallback('chat.attachments.voice.title', 'Messaggio vocale')}</span>
                                <span className="swf-chat-attach-item-subtitle">
                                    {localizeWithFallback('chat.attachments.voice.subtitle', 'Registra e invia un audio')}
                                </span>
                            </span>
                        </button>
                        <button type="button" className="swf-chat-attach-item" disabled={!gifEnabled} onClick={() => openPanel('gif')}>
                            <span className="swf-chat-attach-item-icon" aria-hidden>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="3" y="5" width="18" height="14" rx="3" />
                                    <circle cx="8.5" cy="10" r="1.5" />
                                    <path d="m21 16-5-5-8 8" />
                                </svg>
                            </span>
                            <span className="swf-chat-attach-item-copy">
                                <span className="swf-chat-attach-item-title">{localizeWithFallback('chat.attachments.gif.title', 'Invia una GIF')}</span>
                                <span className="swf-chat-attach-item-subtitle">
                                    {gifEnabled
                                        ? localizeWithFallback('chat.attachments.gif.subtitle', 'Scegli dal catalogo')
                                        : localizeWithFallback('chat.attachments.gif.unavailable', 'Non disponibile')}
                                </span>
                            </span>
                        </button>
                        <ChatInputBubbleTail />
                    </Popover.Content>
                </Popover.Portal>
            </Popover.Root>
            {panel === 'voice' && <ChatInputVoiceRecorderView notice={notice} onCancel={closePanel} onSend={sendVoice} />}
            {panel === 'gif' && <ChatGifPickerView onClose={closePanel} onSelect={sendGif} />}
        </>
    );
};
