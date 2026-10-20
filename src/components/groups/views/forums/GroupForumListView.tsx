import { ForumData, ForumsListMessageEvent, GetForumsListMessageComposer } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { GetUserProfile, LocalizeText, SendMessageComposer } from '../../../../api';
import { Column, Flex, LayoutBadgeImageView, Text } from '../../../../common';
import { useMessageEvent } from '../../../../hooks';

const FORUMS_PER_PAGE = 20;

interface GroupForumListViewProps {
    onOpenForum: (groupId: number) => void;
}

export const GroupForumListView: FC<GroupForumListViewProps> = (props) => {
    const { onOpenForum = null } = props;
    const [forums, setForums] = useState<ForumData[]>([]);
    const [listMode, setListMode] = useState<number>(0); // 0 = most active
    const [startIndex, setStartIndex] = useState<number>(0);
    const [totalForums, setTotalForums] = useState<number>(0);

    useMessageEvent<ForumsListMessageEvent>(ForumsListMessageEvent, (event) => {
        const parser = event.getParser();

        setTotalForums(parser.totalAmount);

        if (parser.startIndex === 0) {
            setForums(parser.forums);
        } else {
            setForums((prev) => [...prev, ...parser.forums]);
        }
    });

    useEffect(() => {
        SendMessageComposer(new GetForumsListMessageComposer(listMode, startIndex, FORUMS_PER_PAGE));
    }, [listMode, startIndex]);

    const formatTimeAgo = (seconds: number): string => {
        if (seconds < 60) return `${seconds}s ${LocalizeText('messageboard.time.ago')}`;
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${LocalizeText('messageboard.time.ago')}`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ${LocalizeText('messageboard.time.ago')}`;

        return `${Math.floor(seconds / 86400)}d ${LocalizeText('messageboard.time.ago')}`;
    };

    return (
        <Column className="nitro-group-forum__view" gap={0}>
            <Flex className="nitro-group-forum__toolbar" alignItems="center" justifyContent="between">
                <Text className="nitro-group-forum__title">{LocalizeText('messageboard.all.threads.header')}</Text>
                <Flex className="nitro-group-forum__actions" alignItems="center">
                    <select
                        value={listMode}
                        onChange={(e) => {
                            setListMode(parseInt(e.target.value));
                            setStartIndex(0);
                        }}
                    >
                        <option value={0}>{LocalizeText('groupforum.list.tab.most_active')}</option>
                        <option value={2}>{LocalizeText('groupforum.list.tab.my_forums')}</option>
                    </select>
                </Flex>
            </Flex>
            <Column className="nitro-group-forum__list" gap={0}>
                {forums.map((forum) => {
                    return (
                        <Flex
                            key={forum.groupId}
                            className="nitro-group-forum__card is-clickable"
                            alignItems="center"
                            onClick={() => onOpenForum(forum.groupId)}
                        >
                            <div className="nitro-group-forum__badge">
                                <LayoutBadgeImageView badgeCode={forum.icon} isGroup={true} />
                            </div>
                            <Column className="nitro-group-forum__card-body" gap={0}>
                                <Text className="nitro-group-forum__title">{forum.name}</Text>
                                <Text className="nitro-group-forum__note">{forum.description}</Text>
                                {forum.lastMessageAuthorId > 0 && (
                                    <div className="nitro-group-forum__meta">
                                        <span>{LocalizeText('messageboard.last.message')}</span>
                                        <span
                                            className="nitro-group-forum__link"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                GetUserProfile(forum.lastMessageAuthorId);
                                            }}
                                        >
                                            {forum.lastMessageAuthorName}
                                        </span>
                                        <span>{formatTimeAgo(forum.lastMessageTimeAsSecondsAgo)}</span>
                                    </div>
                                )}
                            </Column>
                            <Flex className="nitro-group-forum__stats">
                                <Column className="nitro-group-forum__stat">
                                    <span className="nitro-group-forum__stat-number">{forum.totalThreads}</span>
                                    <span className="nitro-group-forum__stat-label">{LocalizeText('groupforum.view.threads')}</span>
                                </Column>
                                <Column className="nitro-group-forum__stat">
                                    <span className="nitro-group-forum__stat-number">{forum.totalMessages}</span>
                                    <span className="nitro-group-forum__stat-label">{LocalizeText('messageboard.messages')}</span>
                                </Column>
                                {forum.unreadMessages > 0 && (
                                    <Column className="nitro-group-forum__stat nitro-group-forum__stat--unread">
                                        <span className="nitro-group-forum__stat-number">{forum.unreadMessages}</span>
                                        <span className="nitro-group-forum__stat-label">{LocalizeText('messageboard.unread')}</span>
                                    </Column>
                                )}
                            </Flex>
                        </Flex>
                    );
                })}
                {forums.length === 0 && (
                    <Column className="nitro-group-forum__empty">
                        <Text>{LocalizeText('groupforum.list.no_forums')}</Text>
                    </Column>
                )}
                {forums.length < totalForums && (
                    <Flex className="nitro-group-forum__more">
                        <button className="nitro-group-forum__pill" type="button" onClick={() => setStartIndex(forums.length)}>
                            {LocalizeText('groupforum.list.load_more')}
                        </button>
                    </Flex>
                )}
            </Column>
        </Column>
    );
};
