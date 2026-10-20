import {
    ExtendedForumData,
    GetThreadsMessageComposer,
    GuildForumThread,
    GuildForumThreadsEvent,
    ModerateThreadMessageComposer,
    PostThreadMessageEvent
} from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { GetUserProfile, LocalizeText, SendMessageComposer } from '../../../../api';
import { Column, Flex, LayoutBadgeImageView, Text } from '../../../../common';
import { useMessageEvent } from '../../../../hooks';

const THREADS_PER_PAGE = 20;

interface GroupForumThreadListViewProps {
    groupId: number;
    forumData: ExtendedForumData;
    onOpenThread: (groupId: number, threadId: number, thread?: GuildForumThread) => void;
    onNewThread: () => void;
    onOpenSettings: () => void;
    onBack: () => void;
}

export const GroupForumThreadListView: FC<GroupForumThreadListViewProps> = (props) => {
    const { groupId = 0, forumData = null, onOpenThread = null, onNewThread = null, onOpenSettings = null, onBack = null } = props;
    const effectiveGroupId = forumData?.groupId || groupId;
    const [threads, setThreads] = useState<GuildForumThread[]>([]);
    const [startIndex, setStartIndex] = useState<number>(0);
    const [totalThreads, setTotalThreads] = useState<number>(0);

    useMessageEvent<GuildForumThreadsEvent>(GuildForumThreadsEvent, (event) => {
        const parser = event.getParser();

        if (parser.groupId !== effectiveGroupId) return;

        setTotalThreads(parser.amount);

        if (parser.startIndex === 0) {
            setThreads(parser.threads);
        } else {
            setThreads((prev) => [...prev, ...parser.threads]);
        }
    });

    useMessageEvent<PostThreadMessageEvent>(PostThreadMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.groupId !== effectiveGroupId) return;

        setThreads((prev) => [parser.thread, ...prev]);
    });

    useEffect(() => {
        if (!effectiveGroupId) return;

        setThreads([]);
        setStartIndex(0);
        SendMessageComposer(new GetThreadsMessageComposer(effectiveGroupId, 0, THREADS_PER_PAGE));
    }, [effectiveGroupId]);

    const formatTimeAgo = (seconds: number): string => {
        if (seconds < 60) return `${seconds}s ${LocalizeText('messageboard.time.ago')}`;
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${LocalizeText('messageboard.time.ago')}`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ${LocalizeText('messageboard.time.ago')}`;

        return `${Math.floor(seconds / 86400)}d ${LocalizeText('messageboard.time.ago')}`;
    };

    const getThreadStateText = (thread: GuildForumThread): string => {
        if (thread.state === 10) return LocalizeText('messageboard.thread.hidden.by.admin');
        if (thread.state === 20) return LocalizeText('messageboard.thread.permanently.deleted.by.moderator');

        return null;
    };

    const canModerate = forumData && forumData.hasModeratePermissionError;

    const pinnedThreads = threads.filter((t) => t.isPinned);
    const normalThreads = threads.filter((t) => !t.isPinned);
    const sortedThreads = [...pinnedThreads, ...normalThreads];

    const restoreThread = (thread: GuildForumThread) => {
        SendMessageComposer(new ModerateThreadMessageComposer(effectiveGroupId, thread.threadId, 1));
    };

    return (
        <Column className="nitro-group-forum__view" gap={0}>
            <Flex className="nitro-group-forum__toolbar" alignItems="center" justifyContent="between">
                <button className="nitro-group-forum__pill" type="button" onClick={onBack}>
                    <span className="nitro-group-forum__chevron" />
                    {LocalizeText('groupforum.view.back')}
                </button>
                <Flex className="nitro-group-forum__actions" alignItems="center">
                    {forumData && forumData.canChangeSettings && (
                        <button className="nitro-group-forum__pill" type="button" onClick={onOpenSettings}>
                            {LocalizeText('groupforum.view.settings.header')}
                        </button>
                    )}
                    {forumData && forumData.hasReadPermissionError && forumData.hasPostThreadPermissionError && (
                        <button className="nitro-group-forum__pill nitro-group-forum__pill--accent" type="button" onClick={onNewThread}>
                            {LocalizeText('messageboard.new.thread.button')}
                        </button>
                    )}
                </Flex>
            </Flex>
            {forumData && (
                <Flex className="nitro-group-forum__forum-head" alignItems="center">
                    <div className="nitro-group-forum__badge">
                        <LayoutBadgeImageView badgeCode={forumData.icon} isGroup={true} />
                    </div>
                    <Column className="nitro-group-forum__card-body" gap={0}>
                        <Text className="nitro-group-forum__title">{forumData.name}</Text>
                        <Text className="nitro-group-forum__note">{forumData.description}</Text>
                    </Column>
                    <Flex className="nitro-group-forum__stats">
                        <Column className="nitro-group-forum__stat">
                            <span className="nitro-group-forum__stat-number">{forumData.totalThreads}</span>
                            <span className="nitro-group-forum__stat-label">{LocalizeText('groupforum.view.threads')}</span>
                        </Column>
                        <Column className="nitro-group-forum__stat">
                            <span className="nitro-group-forum__stat-number">{forumData.totalMessages}</span>
                            <span className="nitro-group-forum__stat-label">{LocalizeText('messageboard.messages')}</span>
                        </Column>
                    </Flex>
                </Flex>
            )}
            {forumData && !forumData.hasReadPermissionError && (
                <Column className="nitro-group-forum__empty">
                    <Text bold>{LocalizeText('groupforum.view.error.operation_read')}</Text>
                    <Text>{LocalizeText('groupforum.view.error.' + forumData.readPermissionError)}</Text>
                </Column>
            )}
            {(!forumData || forumData.hasReadPermissionError) && (
                <Column className="nitro-group-forum__list" gap={0}>
                    {sortedThreads.map((thread) => {
                        const stateText = getThreadStateText(thread);

                        if (stateText) {
                            return (
                                <Flex key={thread.threadId} className="nitro-group-forum__card nitro-group-forum__card--hidden" alignItems="center" justifyContent="between">
                                    <Column className="nitro-group-forum__card-body" gap={0}>
                                        <Text className="nitro-group-forum__note">{stateText}</Text>
                                        {canModerate && <Text className="nitro-group-forum__title">{thread.header}</Text>}
                                    </Column>
                                    {canModerate && (
                                        <button className="nitro-group-forum__pill" type="button" onClick={() => restoreThread(thread)}>
                                            {LocalizeText('groupforum.thread.restore')}
                                        </button>
                                    )}
                                </Flex>
                            );
                        }

                        return (
                            <Flex
                                key={thread.threadId}
                                className={`nitro-group-forum__card is-clickable${thread.isPinned ? ' nitro-group-forum__card--pinned' : ''}`}
                                alignItems="center"
                                onClick={() => onOpenThread(effectiveGroupId, thread.threadId, thread)}
                            >
                                <Column className="nitro-group-forum__card-body" gap={0}>
                                    <div className="nitro-group-forum__card-title">
                                        {thread.isPinned && <i className="fas fa-thumbtack text-warning" />}
                                        {thread.isLocked && <i className="fas fa-lock text-muted" />}
                                        <Text bold={thread.unreadMessagesCount > 0} className="truncate">
                                            {thread.header}
                                        </Text>
                                    </div>
                                    <div className="nitro-group-forum__meta">
                                        <span>{LocalizeText('messageboard.started.by')}</span>
                                        <span
                                            className="nitro-group-forum__link"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                GetUserProfile(thread.authorId);
                                            }}
                                        >
                                            {thread.authorName}
                                        </span>
                                        <span>· {formatTimeAgo(thread.creationTimeAsSecondsAgo)}</span>
                                    </div>
                                    <div className="nitro-group-forum__meta">
                                        <span>{LocalizeText('messageboard.last.message')}</span>
                                        <span
                                            className="nitro-group-forum__link"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                GetUserProfile(thread.lastUserId);
                                            }}
                                        >
                                            {thread.lastUserName}
                                        </span>
                                        <span>· {formatTimeAgo(thread.lastCommentTime)}</span>
                                    </div>
                                </Column>
                                <Flex className="nitro-group-forum__stats">
                                    <Column className="nitro-group-forum__stat">
                                        <span className="nitro-group-forum__stat-number">{thread.totalMessages}</span>
                                        <span className="nitro-group-forum__stat-label">{LocalizeText('messageboard.messages')}</span>
                                    </Column>
                                    {thread.unreadMessagesCount > 0 && (
                                        <Column className="nitro-group-forum__stat nitro-group-forum__stat--unread">
                                            <span className="nitro-group-forum__stat-number">{thread.unreadMessagesCount}</span>
                                            <span className="nitro-group-forum__stat-label">{LocalizeText('messageboard.unread')}</span>
                                        </Column>
                                    )}
                                </Flex>
                            </Flex>
                        );
                    })}
                    {sortedThreads.length === 0 && (
                        <Column className="nitro-group-forum__empty">
                            <Text>{LocalizeText('groupforum.view.no_threads')}</Text>
                        </Column>
                    )}
                    {threads.length < totalThreads && (
                        <Flex className="nitro-group-forum__more">
                            <button
                                className="nitro-group-forum__pill"
                                type="button"
                                onClick={() => {
                                    const nextIndex = threads.length;
                                    setStartIndex(nextIndex);
                                    SendMessageComposer(new GetThreadsMessageComposer(effectiveGroupId, nextIndex, THREADS_PER_PAGE));
                                }}
                            >
                                {LocalizeText('groupforum.list.load_more')}
                            </button>
                        </Flex>
                    )}
                </Column>
            )}
        </Column>
    );
};
