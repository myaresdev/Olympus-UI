import {
    ClearMessengerConversationComposer,
    ConsoleReadReceiptEvent,
    ConsoleTypingComposer,
    CreateLinkEvent,
    DeleteMessengerMessageComposer,
    FriendIsTypingEvent,
    FriendListUpdateEvent,
    GetSessionDataManager,
    MarkConsoleReadComposer,
    MarkMessengerReadComposer,
    MessengerMessageAckEvent,
    MessengerMessageDeletedEvent,
    MessengerMessageEvent,
    MessengerMessageFailedEvent,
    MessengerReadCursorEvent,
    NewConsoleMessageEvent,
    RoomInviteErrorEvent,
    RoomInviteEvent,
    SendMessageComposer as SendMessageComposerPacket
} from '@olympus/renderer';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getPearPhoneApp } from '@/state/pearPhone';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import {
    CloneObject,
    LocalizeText,
    MessengerIconState,
    MessengerThread,
    MessengerThreadChat,
    NotificationAlertType,
    PlaySound,
    SendMessageComposer,
    SoundNames,
    selectMessages,
    selectMessengerIconState
} from '../../api';
import { useMessageEvent } from '../events';
import { useNotification } from '../notification';
import { IResolvedTranslation, useTranslation } from '../translation';
import { showMessengerBrowserNotification, useMessengerActions, useMessengerHistory, useMessengerRealtime, useMessengerStore } from './messenger';
import { useFriends } from './useFriends';

const HABBICON_MESSAGE_PATTERN = /^\uE000\d+$/;

const useMessengerState = () => {
    // Still load-bearing after FriendsPersistentMessengerView was removed: the realtime
    // store drives the messenger icon state and history prefetch for the SWF window.
    const persistentState = useMessengerRealtime();
    const persistentHistory = useMessengerHistory();
    const persistentActions = useMessengerActions();
    const { dispatch: persistentDispatch } = useMessengerStore();
    const [messageThreads, setMessageThreads] = useState<MessengerThread[]>([]);
    const [activeThreadId, setActiveThreadId] = useState<number>(-1);
    const [hiddenThreadIds, setHiddenThreadIds] = useState<number[]>([]);
    const [iconState, setIconState] = useState<number>(MessengerIconState.HIDDEN);
    const { friends = [], getFriend = null } = useFriends();
    const { simpleAlert = null } = useNotification();
    const { settings, translateIncoming } = useTranslation();

    const [typingUserIds, setTypingUserIds] = useState<number[]>([]);
    const typingTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
    const historyMessageIdsRef = useRef<Map<number, Set<number>>>(new Map());
    const pendingChatsRef = useRef<Map<string, { threadId: number; chatId: number }>>(new Map());
    const activeThreadIdRef = useRef(activeThreadId);
    activeThreadIdRef.current = activeThreadId;
    const hiddenThreadIdsRef = useRef(hiddenThreadIds);

    const messageThreadsRef = useRef(messageThreads);
    messageThreadsRef.current = messageThreads;
    hiddenThreadIdsRef.current = hiddenThreadIds;

    const visibleThreads = useMemo(() => messageThreads.filter((thread) => hiddenThreadIds.indexOf(thread.threadId) === -1), [messageThreads, hiddenThreadIds]);
    const activeThread = useMemo(
        () => activeThreadId > 0 && visibleThreads.find((thread) => thread.threadId === activeThreadId || null),
        [activeThreadId, visibleThreads]
    );

    const findConversation = (participantId: number) =>
        persistentState.conversationIds
            .map((conversationId) => persistentState.conversationsById[conversationId])
            .find((candidate) => candidate?.type === 0 && candidate.participantId === participantId) || null;

    const rememberServerMessage = (conversationId: number, messageId: number) => {
        if (conversationId <= 0 || messageId <= 0) return;

        const knownMessageIds = historyMessageIdsRef.current.get(conversationId) ?? new Set<number>();

        knownMessageIds.add(messageId);
        historyMessageIdsRef.current.set(conversationId, knownMessageIds);
    };

    const getMessageThread = (userId: number) => {
        let thread = messageThreadsRef.current.find((thread) => thread.participant && thread.participant.id === userId);

        if (!thread) {
            const friend = getFriend(userId);

            if (!friend) return null;

            thread = new MessengerThread(friend);

            thread.addMessage(null, LocalizeText('messenger.moderationinfo'), 0, null, MessengerThreadChat.SECURITY_NOTIFICATION);

            thread.setRead();

            messageThreadsRef.current = [...messageThreadsRef.current, thread];
            setMessageThreads((prevValue) => prevValue.some((existing) => existing.threadId === thread.threadId) ? prevValue : [...prevValue, thread]);
        } else {
            const hiddenIndex = hiddenThreadIdsRef.current.indexOf(thread.threadId);

            if (hiddenIndex >= 0) {
                setHiddenThreadIds((prevValue) => {
                    const newValue = [...prevValue];

                    newValue.splice(hiddenIndex, 1);

                    return newValue;
                });
            }
        }

        return thread;
    };

    const closeThread = (threadId: number) => {
        setHiddenThreadIds((prevValue) => {
            const newValue = [...prevValue];

            if (newValue.indexOf(threadId) >= 0) return prevValue;

            newValue.push(threadId);

            return newValue;
        });

        if (activeThreadId === threadId) setActiveThreadId(-1);
    };

    const sendMessage = (
        thread: MessengerThread,
        senderId: number,
        messageText: string,
        secondsSinceSent: number = 0,
        extraData: string = null,
        messageType: number = MessengerThreadChat.CHAT,
        translation: IResolvedTranslation = null,
        serverId: number = 0
    ) => {
        if (!thread || !messageText || !messageText.length) return;

        const ownMessage = senderId === GetSessionDataManager().userId;
        let pendingClientId: string = null;

        if (ownMessage && messageText.length <= 255) {
            // friends go through the persistent messenger (stored, delivered offline too); the Staff Chat keeps the core packet
            if (thread.participant.id > 0) {
                const conversation = findConversation(thread.participant.id);

                pendingClientId = persistentActions.sendMessage(conversation?.id > 0 ? conversation.id : 0, thread.participant.id, messageText).clientId;
            } else {
                SendMessageComposer(new SendMessageComposerPacket(thread.participant.id, messageText));
            }
        }

        let addedChatId = -1;

        setMessageThreads((prevValue) => {
            const newValue = [...prevValue];
            const index = newValue.findIndex((newThread) => newThread.threadId === thread.threadId);

            if (index === -1) return prevValue;

            thread = CloneObject(newValue[index]);

            if (ownMessage && thread.groups.length === 1) PlaySound(SoundNames.MESSENGER_NEW_THREAD);

            const isNotification = messageType === MessengerThreadChat.ROOM_INVITE || messageType === MessengerThreadChat.STATUS_NOTIFICATION;
            const addedChat = thread.addMessage(
                isNotification ? null : senderId,
                messageText,
                secondsSinceSent,
                extraData,
                messageType
            );

            addedChatId = addedChat?.id || -1;

            if (addedChat && serverId > 0) addedChat.setServerId(serverId);
            if (addedChat && pendingClientId) pendingChatsRef.current.set(pendingClientId, { threadId: thread.threadId, chatId: addedChat.id });

            if (translation && messageType === MessengerThreadChat.CHAT)
                addedChat?.setTranslation(translation.originalText, translation.translatedText, translation.detectedLanguage, translation.targetLanguage);

            if (activeThreadId === thread.threadId) thread.setRead();

            newValue[index] = thread;

            if (!ownMessage && messageType !== MessengerThreadChat.STATUS_NOTIFICATION && thread.unread) PlaySound(SoundNames.MESSENGER_MESSAGE_RECEIVED);

            return newValue;
        });

        const canTranslateMessage = !translation && settings.enabled && messageType === MessengerThreadChat.CHAT && !!messageText?.trim().length;

        if (!canTranslateMessage || addedChatId <= 0) return;

        void translateIncoming(messageText).then((translation) => {
            if (!translation) return;

            setMessageThreads((prevValue) => {
                const newValue = [...prevValue];
                const index = newValue.findIndex((newThread) => newThread.threadId === thread.threadId);

                if (index === -1) return prevValue;

                const clonedThread = CloneObject(newValue[index]);
                const chat = clonedThread.getChat(addedChatId);

                if (!chat) return prevValue;

                chat.setTranslation(translation.originalText, translation.translatedText, translation.detectedLanguage, translation.targetLanguage);
                newValue[index] = clonedThread;

                return newValue;
            });
        });
    };

    const deleteMessage = (chat: MessengerThreadChat) => {
        if (!chat || chat.serverId <= 0) return;

        SendMessageComposer(new DeleteMessengerMessageComposer(chat.serverId));
    };

    const clearConversation = (thread: MessengerThread) => {
        const conversation = thread?.participant ? findConversation(thread.participant.id) : null;

        if (!conversation || conversation.id <= 0) return;

        SendMessageComposer(new ClearMessengerConversationComposer(conversation.id));
        persistentDispatch({ type: 'conversationCleared', conversationId: conversation.id });

        setMessageThreads((prevValue) => {
            const index = prevValue.findIndex((existing) => existing.threadId === thread.threadId);

            if (index === -1) return prevValue;

            const newValue = [...prevValue];
            const cleared = CloneObject(newValue[index]);

            cleared.clearChats();
            cleared.addMessage(null, LocalizeText('messenger.moderationinfo'), 0, null, MessengerThreadChat.SECURITY_NOTIFICATION);
            cleared.setRead();
            newValue[index] = cleared;

            return newValue;
        });
    };

    const sendTypingStatus = (peerId: number, isTyping: boolean) => {
        if (!peerId || peerId <= 0) return;

        SendMessageComposer(new ConsoleTypingComposer(peerId, isTyping));
    };

    useMessageEvent<NewConsoleMessageEvent>(NewConsoleMessageEvent, (event) => {
        const parser = event.getParser();
        const thread = getMessageThread(parser.senderId);

        if (!thread) return;

        if (parser.extraData === 'offline-sent') {
            sendMessage(thread, null, LocalizeText('messenger.notification.persisted_message_sent'), 0, null, MessengerThreadChat.STATUS_NOTIFICATION);
            return;
        }

        sendMessage(thread, parser.senderId, parser.messageText, parser.secondsSinceSent, parser.extraData);
        if (thread.threadId === activeThreadId && parser.senderId > 0) SendMessageComposer(new MarkConsoleReadComposer(parser.senderId));
    });

    useMessageEvent<MessengerMessageEvent>(MessengerMessageEvent, (event) => {
        const message = event.getParser().message;
        const thread = getMessageThread(message.senderId);

        rememberServerMessage(message.conversationId, message.id);

        if (!thread) return;

        const now = Math.floor(Date.now() / 1000);

        sendMessage(thread, message.senderId, message.message, Math.max(0, now - message.createdAt), message.metadata || null, message.type, null, message.id);

        const isReading = thread.threadId === activeThreadIdRef.current && getPearPhoneApp() === 'messenger' && !document.hidden;

        if (isReading) {
            const ownUserId = GetSessionDataManager().userId;

            SendMessageComposer(new MarkMessengerReadComposer(message.conversationId, message.id));
            SendMessageComposer(new MarkConsoleReadComposer(message.senderId));
            persistentDispatch({ type: 'readCursorAdvanced', conversationId: message.conversationId, readerId: ownUserId, messageId: message.id, ownUserId });
            return;
        }

        showMessengerBrowserNotification({
            title: thread.participant.name,
            body: HABBICON_MESSAGE_PATTERN.test(message.message) ? LocalizeText('messenger.notification.habbicon') : message.message,
            conversationId: message.conversationId,
            onClick: () => CreateLinkEvent(`friends-messenger/${message.senderId}`)
        });
    });

    useMessageEvent<MessengerMessageAckEvent>(MessengerMessageAckEvent, (event) => {
        const parser = event.getParser();
        const clientId = `c-${parser.confirmationId}`;
        const pending = pendingChatsRef.current.get(clientId);

        if (!pending) return;

        pendingChatsRef.current.delete(clientId);
        rememberServerMessage(parser.conversationId, parser.messageId);

        setMessageThreads((prevValue) => {
            const index = prevValue.findIndex((thread) => thread.threadId === pending.threadId);

            if (index === -1) return prevValue;

            const newValue = [...prevValue];
            const thread = CloneObject(newValue[index]);
            const chat = thread.getChat(pending.chatId);

            if (!chat) return prevValue;

            chat.setServerId(parser.messageId);
            chat.setStatus(MessengerThreadChat.DELIVERED);
            newValue[index] = thread;

            return newValue;
        });
    });

    useMessageEvent<MessengerMessageFailedEvent>(MessengerMessageFailedEvent, (event) => {
        const clientId = `c-${event.getParser().confirmationId}`;
        const pending = pendingChatsRef.current.get(clientId);

        if (!pending) return;

        pendingChatsRef.current.delete(clientId);

        const thread = messageThreadsRef.current.find((existing) => existing.threadId === pending.threadId);

        if (thread) sendMessage(thread, null, LocalizeText('messenger.notification.send_failed'), 0, null, MessengerThreadChat.STATUS_NOTIFICATION);
    });

    useMessageEvent<MessengerMessageDeletedEvent>(MessengerMessageDeletedEvent, (event) => {
        const messageId = event.getParser().messageId;

        setMessageThreads((prevValue) => {
            const index = prevValue.findIndex((thread) => thread.groups.some((group) => group.chats.some((chat) => chat.serverId === messageId)));

            if (index === -1) return prevValue;

            const newValue = [...prevValue];
            const thread = CloneObject(newValue[index]);

            thread.removeChatByServerId(messageId);
            newValue[index] = thread;

            return newValue;
        });
    });

    useMessageEvent<MessengerReadCursorEvent>(MessengerReadCursorEvent, (event) => {
        const parser = event.getParser();
        const ownUserId = GetSessionDataManager().userId;

        if (parser.readerId === ownUserId) return;

        setMessageThreads((prevValue) => {
            const index = prevValue.findIndex((thread) => thread.participant && thread.participant.id === parser.readerId);

            if (index === -1) return prevValue;

            const newValue = [...prevValue];

            newValue[index] = CloneObject(newValue[index]);
            newValue[index].setMessagesReadFromUser(ownUserId);

            return newValue;
        });
    });

    useMessageEvent<FriendListUpdateEvent>(FriendListUpdateEvent, (event) => {
        const parser = event.getParser();

        if (!parser.updatedFriends.length) return;

        setMessageThreads((prevValue) => {
            const newValue = [...prevValue];
            let changed = false;

            for (const updatedFriend of parser.updatedFriends) {
                const index = newValue.findIndex((thread) => thread.participant?.id === updatedFriend.id);

                if (index === -1) continue;

                const thread = CloneObject(newValue[index]);
                const wasOnline = thread.participant.online;

                thread.participant.online = updatedFriend.online;

                if (wasOnline !== updatedFriend.online && hiddenThreadIdsRef.current.indexOf(thread.threadId) === -1) {
                    thread.addMessage(
                        null,
                        LocalizeText(updatedFriend.online ? 'messenger.notification.online' : 'messenger.notification.offline'),
                        0,
                        null,
                        MessengerThreadChat.STATUS_NOTIFICATION
                    );

                    if (activeThreadId === thread.threadId) thread.setRead();
                }

                newValue[index] = thread;
                changed = true;
            }

            return changed ? newValue : prevValue;
        });
    });

    useEffect(() => {
        // every stored conversation with a friend becomes a thread, so offline messages show up at login
        for (const conversationId of persistentState.conversationIds) {
            const conversation = persistentState.conversationsById[conversationId];

            if (!conversation || conversation.type !== 0 || conversation.id <= 0 || conversation.participantId <= 0) continue;
            if (messageThreadsRef.current.some((thread) => thread.participant?.id === conversation.participantId)) continue;

            getMessageThread(conversation.participantId);
        }
    }, [persistentState.conversationIds, persistentState.conversationsById, friends]);

    useEffect(() => {
        for (const thread of messageThreads) {
            const participantId = thread.participant?.id ?? 0;
            if (participantId <= 0) continue;

            const conversation = persistentState.conversationIds
                .map((conversationId) => persistentState.conversationsById[conversationId])
                .find((candidate) => candidate?.type === 0 && candidate.participantId === participantId);

            if (conversation?.id > 0) persistentHistory.loadInitial(conversation.id);
        }
    }, [messageThreads, persistentHistory, persistentState.conversationIds, persistentState.conversationsById]);

    useEffect(() => {
        const now = Math.floor(Date.now() / 1000);

        const ownUserId = GetSessionDataManager().userId;

        setMessageThreads((previousThreads) => {
            let changed = false;
            const nextThreads = [...previousThreads];

            for (let index = 0; index < nextThreads.length; index++) {
                const currentThread = nextThreads[index];
                const participantId = currentThread.participant?.id ?? 0;
                if (participantId <= 0) continue;

                const conversation = persistentState.conversationIds
                    .map((conversationId) => persistentState.conversationsById[conversationId])
                    .find((candidate) => candidate?.type === 0 && candidate.participantId === participantId);
                if (!conversation || !persistentState.historyByConversation[conversation.id]?.loaded) continue;

                const knownMessageIds = historyMessageIdsRef.current.get(conversation.id) ?? new Set<number>();
                const historyMessages = selectMessages(persistentState, conversation.id)
                    .filter((message) => message.id > 0 && !knownMessageIds.has(message.id));
                if (!historyMessages.length) continue;

                const thread = CloneObject(currentThread);
                for (const message of historyMessages) {
                    const chat = thread.addMessage(
                        message.senderId,
                        message.message,
                        Math.max(0, now - message.createdAt),
                        message.metadata || null,
                        message.type
                    );
                    chat?.setServerId(message.id);
                    if (chat && message.senderId === ownUserId) chat.setStatus(message.status === 'read' ? MessengerThreadChat.READ : MessengerThreadChat.DELIVERED);
                    knownMessageIds.add(message.id);
                }
                if (conversation.unreadCount === 0 || activeThreadIdRef.current === thread.threadId) thread.setRead();
                historyMessageIdsRef.current.set(conversation.id, knownMessageIds);
                nextThreads[index] = thread;
                changed = true;
            }

            return changed ? nextThreads : previousThreads;
        });
    }, [persistentState]);

    useMessageEvent<RoomInviteEvent>(RoomInviteEvent, (event) => {
        const parser = event.getParser();
        const thread = getMessageThread(parser.senderId);

        if (!thread) return;

        sendMessage(thread, parser.senderId, parser.messageText, 0, null, MessengerThreadChat.ROOM_INVITE);
    });

    useMessageEvent<RoomInviteErrorEvent>(RoomInviteErrorEvent, (event) => {
        const parser = event.getParser();

        simpleAlert(
            `Received room invite error: ${parser.errorCode},recipients: ${parser.failedRecipients.join(',')}`,
            NotificationAlertType.DEFAULT,
            null,
            null,
            LocalizeText('friendlist.alert.title')
        );
    });

    useMessageEvent<FriendIsTypingEvent>(FriendIsTypingEvent, (event) => {
        const parser = event.getParser();
        const senderId = parser.senderId;

        if (senderId <= 0) return;

        const timers = typingTimersRef.current;
        const existing = timers.get(senderId);

        if (existing) {
            clearTimeout(existing);
            timers.delete(senderId);
        }

        if (parser.isTyping) {
            setTypingUserIds((prev) => (prev.indexOf(senderId) >= 0 ? prev : [...prev, senderId]));

            timers.set(
                senderId,
                setTimeout(() => {
                    typingTimersRef.current.delete(senderId);
                    setTypingUserIds((prev) => prev.filter((id) => id !== senderId));
                }, 6000)
            );
        } else {
            setTypingUserIds((prev) => prev.filter((id) => id !== senderId));
        }
    });

    useMessageEvent<ConsoleReadReceiptEvent>(ConsoleReadReceiptEvent, (event) => {
        const parser = event.getParser();
        const ownUserId = GetSessionDataManager().userId;

        setMessageThreads((prevValue) => {
            const index = prevValue.findIndex((thread) => thread.participant && thread.participant.id === parser.readerId);

            if (index === -1) return prevValue;

            const newValue = [...prevValue];

            newValue[index] = CloneObject(newValue[index]);
            newValue[index].setMessagesReadFromUser(ownUserId);

            return newValue;
        });
    });

    useEffect(() => {
        if (activeThreadId <= 0) return;

        const activeThreadValue = messageThreadsRef.current.find((thread) => thread.threadId === activeThreadId);
        const participantId = activeThreadValue?.participant?.id ?? 0;

        setMessageThreads((prevValue) => {
            const newValue = [...prevValue];
            const index = newValue.findIndex((newThread) => newThread.threadId === activeThreadId);

            if (index >= 0) {
                newValue[index] = CloneObject(newValue[index]);
                newValue[index].setRead();
            }

            return newValue;
        });

        if (participantId <= 0) return;

        SendMessageComposer(new MarkConsoleReadComposer(participantId));

        const conversation = findConversation(participantId);

        if (conversation?.id > 0 && conversation.lastMessageId > 0) {
            SendMessageComposer(new MarkMessengerReadComposer(conversation.id, conversation.lastMessageId));
            persistentDispatch({ type: 'readCursorAdvanced', conversationId: conversation.id, readerId: GetSessionDataManager().userId, messageId: conversation.lastMessageId, ownUserId: GetSessionDataManager().userId });
        }
    }, [activeThreadId]);

    useEffect(() => {
        setIconState(selectMessengerIconState(persistentState, visibleThreads.length > 0, visibleThreads.some(thread => thread.unreadCount > 0)));
    }, [persistentState, visibleThreads]);

    return {
        messageThreads,
        activeThread,
        iconState,
        visibleThreads,
        getMessageThread,
        setActiveThreadId,
        closeThread,
        sendMessage,
        deleteMessage,
        clearConversation,
        typingUserIds,
        sendTypingStatus
    };
};

export const useMessenger = () => useSharedHook(useMessengerState);

registerSharedHook(useMessengerState);
