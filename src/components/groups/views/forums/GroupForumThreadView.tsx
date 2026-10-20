import {
    ExtendedForumData,
    GetMessagesMessageComposer,
    GuildForumThread,
    MessageData,
    ModerateMessageMessageComposer,
    ModerateThreadMessageComposer,
    PostMessageMessageComposer,
    PostMessageMessageEvent,
    PostThreadMessageEvent,
    ThreadMessagesMessageEvent,
    UpdateForumReadMarkerEntry,
    UpdateForumReadMarkerMessageComposer,
    UpdateMessageMessageEvent,
    UpdateThreadMessageComposer,
    UpdateThreadMessageEvent
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useRef, useState } from 'react';
import { GetUserProfile, LocalizeText, SendMessageComposer } from '../../../../api';
import { Column, Flex, LayoutAvatarImageView, Text } from '../../../../common';
import { useMessageEvent } from '../../../../hooks';

const MESSAGES_PER_PAGE = 20;

// Message states
const STATE_NORMAL = 0;
const STATE_VISIBLE = 1;
const STATE_HIDDEN_BY_ADMIN = 10;
const STATE_DELETED_BY_MODERATOR = 20;

interface GroupForumThreadViewProps {
    groupId: number;
    threadId: number;
    initialThread?: GuildForumThread;
    forumData: ExtendedForumData;
    onBack: () => void;
}

export const GroupForumThreadView: FC<GroupForumThreadViewProps> = (props) => {
    const { groupId = 0, threadId = 0, initialThread = null, forumData = null, onBack = null } = props;
    const effectiveGroupId = forumData?.groupId || groupId;
    const [messages, setMessages] = useState<MessageData[]>([]);
    const [totalMessages, setTotalMessages] = useState<number>(0);
    const [replyText, setReplyText] = useState<string>('');
    const [threadInfo, setThreadInfo] = useState<GuildForumThread>(initialThread);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useMessageEvent<ThreadMessagesMessageEvent>(ThreadMessagesMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.groupId !== effectiveGroupId || parser.threadId !== threadId) return;

        setTotalMessages(parser.amount);

        if (parser.startIndex === 0) {
            setMessages(parser.messages);
        } else {
            setMessages((prev) => [...prev, ...parser.messages]);
        }

        // Mark messages as read
        if (parser.messages.length > 0) {
            const lastMessage = parser.messages[parser.messages.length - 1];
            SendMessageComposer(new UpdateForumReadMarkerMessageComposer(new UpdateForumReadMarkerEntry(effectiveGroupId, lastMessage.messageId, true)));
        }
    });

    useMessageEvent<PostMessageMessageEvent>(PostMessageMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.groupId !== effectiveGroupId || parser.threadId !== threadId) return;

        setMessages((prev) => [...prev, parser.message]);
    });

    useMessageEvent<PostThreadMessageEvent>(PostThreadMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.groupId !== effectiveGroupId) return;

        // Update thread info if this is our thread
        if (parser.thread.threadId === threadId) {
            setThreadInfo(parser.thread);
        }
    });

    useMessageEvent<UpdateMessageMessageEvent>(UpdateMessageMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.groupId !== effectiveGroupId || parser.threadId !== threadId) return;

        setMessages((prev) =>
            prev.map((msg) => {
                if (msg.messageId === parser.message.messageId) {
                    return parser.message;
                }

                return msg;
            })
        );
    });

    useMessageEvent<UpdateThreadMessageEvent>(UpdateThreadMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.groupId !== effectiveGroupId) return;

        if (parser.thread.threadId === threadId) {
            setThreadInfo(parser.thread);
        }
    });

    useEffect(() => {
        if (!effectiveGroupId || !threadId) return;

        setMessages([]);
        SendMessageComposer(new GetMessagesMessageComposer(effectiveGroupId, threadId, 0, MESSAGES_PER_PAGE));
    }, [effectiveGroupId, threadId]);

    const sendReply = useCallback(() => {
        if (replyText.trim().length < 10 || isSubmitting) return;

        setIsSubmitting(true);
        SendMessageComposer(new PostMessageMessageComposer(effectiveGroupId, threadId, '', replyText.trim()));
        setReplyText('');

        setTimeout(() => setIsSubmitting(false), 1000);
    }, [effectiveGroupId, threadId, replyText, isSubmitting]);

    const togglePinThread = useCallback(() => {
        if (!threadInfo) return;

        // UpdateThreadMessageComposer swaps 3rd/4th params internally: (groupId, threadId, isLocked, isPinned)
        SendMessageComposer(new UpdateThreadMessageComposer(effectiveGroupId, threadId, threadInfo.isLocked, !threadInfo.isPinned));
    }, [effectiveGroupId, threadId, threadInfo]);

    const toggleLockThread = useCallback(() => {
        if (!threadInfo) return;

        // UpdateThreadMessageComposer swaps 3rd/4th params internally: (groupId, threadId, isLocked, isPinned)
        SendMessageComposer(new UpdateThreadMessageComposer(effectiveGroupId, threadId, !threadInfo.isLocked, threadInfo.isPinned));
    }, [effectiveGroupId, threadId, threadInfo]);

    const hideMessage = useCallback(
        (messageId: number) => {
            SendMessageComposer(new ModerateMessageMessageComposer(effectiveGroupId, threadId, messageId, STATE_HIDDEN_BY_ADMIN));
        },
        [effectiveGroupId, threadId]
    );

    const restoreMessage = useCallback(
        (messageId: number) => {
            SendMessageComposer(new ModerateMessageMessageComposer(effectiveGroupId, threadId, messageId, STATE_VISIBLE));
        },
        [effectiveGroupId, threadId]
    );

    const hideThread = useCallback(() => {
        SendMessageComposer(new ModerateThreadMessageComposer(effectiveGroupId, threadId, STATE_HIDDEN_BY_ADMIN));
        onBack();
    }, [effectiveGroupId, threadId, onBack]);

    const deleteThread = useCallback(() => {
        SendMessageComposer(new ModerateThreadMessageComposer(effectiveGroupId, threadId, STATE_DELETED_BY_MODERATOR));
        onBack();
    }, [effectiveGroupId, threadId, onBack]);

    const formatTimeAgo = (seconds: number): string => {
        if (seconds < 60) return `${seconds}s ${LocalizeText('messageboard.time.ago')}`;
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${LocalizeText('messageboard.time.ago')}`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ${LocalizeText('messageboard.time.ago')}`;

        return `${Math.floor(seconds / 86400)}d ${LocalizeText('messageboard.time.ago')}`;
    };

    const getMessageStateText = (message: MessageData): string => {
        if (message.state === STATE_HIDDEN_BY_ADMIN) {
            return LocalizeText('messageboard.message.hidden.by.admin');
        }

        if (message.state === STATE_DELETED_BY_MODERATOR) {
            return LocalizeText('messageboard.message.permanently.deleted.by.moderator');
        }

        return null;
    };

    const canModerate = forumData && forumData.hasModeratePermissionError;
    const canPost = forumData && forumData.hasPostMessagePermissionError;
    const isLocked = threadInfo ? threadInfo.isLocked : false;

    return (
        <Column className="nitro-group-forum__view" gap={0}>
            <Flex className="nitro-group-forum__toolbar" alignItems="center" justifyContent="between">
                <button className="nitro-group-forum__pill" type="button" onClick={onBack}>
                    <span className="nitro-group-forum__chevron" />
                    {LocalizeText('groupforum.view.back')}
                </button>
                {canModerate && (
                    <Flex className="nitro-group-forum__actions" alignItems="center">
                        <button className="nitro-group-forum__pill" type="button" onClick={togglePinThread}>
                            {threadInfo?.isPinned ? LocalizeText('groupforum.thread.unpin') : LocalizeText('groupforum.thread.pin')}
                        </button>
                        <button className="nitro-group-forum__pill" type="button" onClick={toggleLockThread}>
                            {isLocked ? LocalizeText('groupforum.thread.unlock') : LocalizeText('groupforum.thread.lock')}
                        </button>
                        <button className="nitro-group-forum__pill" type="button" onClick={hideThread}>
                            {LocalizeText('groupforum.thread.hide')}
                        </button>
                        <button className="nitro-group-forum__pill nitro-group-forum__pill--danger" type="button" onClick={deleteThread}>
                            {LocalizeText('groupforum.thread.delete')}
                        </button>
                    </Flex>
                )}
            </Flex>
            <Column className="nitro-group-forum__list" gap={0}>
                {messages.map((message) => {
                    const stateText = getMessageStateText(message);

                    if (stateText && !canModerate) {
                        return (
                            <Flex key={message.messageId} className="nitro-group-forum__card nitro-group-forum__card--hidden" alignItems="center">
                                <Text className="nitro-group-forum__note">{stateText}</Text>
                            </Flex>
                        );
                    }

                    return (
                        <Flex
                            key={message.messageId}
                            className={`nitro-group-forum__card nitro-group-forum__message${message.state !== STATE_NORMAL ? ' nitro-group-forum__card--hidden' : ''}`}
                        >
                            <Column className="nitro-group-forum__author" gap={0}>
                                <div className="nitro-group-forum__avatar">
                                    <LayoutAvatarImageView
                                        figure={message.authorFigure}
                                        headOnly={true}
                                        direction={2}
                                        style={{ backgroundSize: '80px auto', backgroundPosition: '-19px -28px' }}
                                    />
                                </div>
                                <span className="nitro-group-forum__link" title={message.authorName} onClick={() => GetUserProfile(message.authorId)}>
                                    {message.authorName}
                                </span>
                                <span className="nitro-group-forum__author-count">
                                    {message.authorPostCount} {LocalizeText('messageboard.messages')}
                                </span>
                            </Column>
                            <Column className="nitro-group-forum__card-body" gap={1}>
                                <Flex className="nitro-group-forum__message-head" justifyContent="between" alignItems="center">
                                    <div className="nitro-group-forum__meta">
                                        <span>{formatTimeAgo(message.creationTime)}</span>
                                        {canModerate && message.state !== STATE_NORMAL && <span>· {stateText}</span>}
                                    </div>
                                    {canModerate && message.state !== STATE_NORMAL && (
                                        <span className="nitro-group-forum__link" onClick={() => restoreMessage(message.messageId)}>
                                            {LocalizeText('groupforum.message.restore')}
                                        </span>
                                    )}
                                    {canModerate && message.state === STATE_NORMAL && (
                                        <span className="nitro-group-forum__danger-link" onClick={() => hideMessage(message.messageId)}>
                                            {LocalizeText('groupforum.message.hide')}
                                        </span>
                                    )}
                                </Flex>
                                {(message.state === STATE_NORMAL || canModerate) && (
                                    <Text className="nitro-group-forum__message-text whitespace-pre-wrap break-words">{message.messageText}</Text>
                                )}
                            </Column>
                        </Flex>
                    );
                })}
                {messages.length < totalMessages && (
                    <Flex className="nitro-group-forum__more">
                        <button
                            className="nitro-group-forum__pill"
                            type="button"
                            onClick={() => {
                                SendMessageComposer(new GetMessagesMessageComposer(effectiveGroupId, threadId, messages.length, MESSAGES_PER_PAGE));
                            }}
                        >
                            {LocalizeText('groupforum.thread.load_more')}
                        </button>
                    </Flex>
                )}
                <div ref={messagesEndRef} />
            </Column>
            {canPost && !isLocked && (
                <Flex className="nitro-group-forum__reply">
                    <textarea
                        placeholder={LocalizeText('messageboard.message.replying.to')}
                        rows={2}
                        maxLength={4000}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                sendReply();
                            }
                        }}
                    />
                    <button
                        className="nitro-group-forum__pill nitro-group-forum__pill--accent"
                        type="button"
                        onClick={sendReply}
                        disabled={replyText.trim().length < 10 || isSubmitting}
                    >
                        {LocalizeText('messageboard.reply.button')}
                    </button>
                </Flex>
            )}
            {isLocked && (
                <Flex className="nitro-group-forum__banner nitro-group-forum__banner--warn">
                    <Text>{LocalizeText('groupforum.thread.locked')}</Text>
                </Flex>
            )}
            {!canPost && !isLocked && forumData && (
                <Flex className="nitro-group-forum__banner">
                    <Text>{LocalizeText('groupforum.view.error.' + forumData.postMessagePermissionError)}</Text>
                </Flex>
            )}
        </Column>
    );
};
