import { MarkMentionsReadComposer, MentionReceivedEvent, MentionsListEvent, RequestMentionsComposer } from '@olympus/renderer';
import { useCallback, useEffect } from 'react';
import { DispatchUiEvent, GetConfigurationValue, GetRoomSession, IMentionEntry, PlaySound, SendMessageComposer, isMentionSaidHere } from '../../api';
import { MentionRoomMessageEvent } from '../../events';
import { useMessageEvent } from '../events';
import { useNotification } from '../notification/useNotification';
import { addMention, setMentions } from './mentionsStore';

// Dedicated mention chime served from nitro-assets/sounds/<sample>.mp3.
const MENTION_SOUND_SAMPLE = 'mentions_notification';

export const useMentionMessages = (): void => {
    const { showMentionBubble } = useNotification();

    const onMentionsList = useCallback((event: MentionsListEvent) => {
        const list = event.getParser().mentions;

        setMentions(
            list.map((m) => ({
                mentionId: m.mentionId,
                senderId: m.senderId,
                senderUsername: m.senderUsername,
                senderFigure: m.senderFigure,
                roomId: m.roomId,
                roomName: m.roomName,
                message: m.message,
                mentionType: m.mentionType,
                timestamp: m.timestamp,
                read: m.read
            }))
        );
    }, []);

    const onMentionReceived = useCallback(
        (event: MentionReceivedEvent) => {
            if (!GetConfigurationValue<boolean>('mentions_ui.enabled', true)) return;

            const m = event.getParser().mention;
            const currentRoomId = GetRoomSession()?.roomId ?? -1;
            /* Said where the target stands, a mention is already on screen: it lands in
               the panel as read, sounds and toasts. Said elsewhere it also counts on the
               bell and shows up as a bubble in the room the target is in. */
            const saidHere = isMentionSaidHere(m.roomId, currentRoomId);

            const entry: IMentionEntry = {
                mentionId: m.mentionId,
                senderId: m.senderId,
                senderUsername: m.senderUsername,
                senderFigure: m.senderFigure,
                roomId: m.roomId,
                roomName: m.roomName,
                message: m.message,
                mentionType: m.mentionType,
                timestamp: m.timestamp,
                read: saidHere
            };

            addMention(entry);

            if (saidHere) {
                SendMessageComposer(new MarkMentionsReadComposer(1, entry.mentionId));
            } else if (currentRoomId > 0) {
                DispatchUiEvent(new MentionRoomMessageEvent(entry.senderUsername, entry.senderFigure, entry.roomName, entry.message));
            }

            if (GetConfigurationValue<boolean>('mentions_ui.sound', true)) PlaySound(MENTION_SOUND_SAMPLE);

            showMentionBubble(entry);
        },
        [showMentionBubble]
    );

    useMessageEvent<MentionsListEvent>(MentionsListEvent, onMentionsList);
    useMessageEvent<MentionReceivedEvent>(MentionReceivedEvent, onMentionReceived);

    useEffect(() => {
        if (!GetConfigurationValue<boolean>('mentions_ui.enabled', true)) return;

        SendMessageComposer(new RequestMentionsComposer());
    }, []);
};
