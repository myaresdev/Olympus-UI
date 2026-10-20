import { ChatRecordData, CreateLinkEvent } from '@olympus/renderer';
import { FC, Fragment, useMemo, useState } from 'react';
import { FaCommentDots, FaDoorOpen, FaSearch, FaSignInAlt, FaTimes, FaTools } from 'react-icons/fa';
import { LocalizeText, TryVisitRoom } from '../../../../api';
import { Column, InfiniteScroll } from '../../../../common';
import { useModTools } from '../../../../hooks';
import { ChatlogRecord } from './ChatlogRecord';

interface ChatlogViewProps {
    records: ChatRecordData[];
    /** Opens already filtered - a user's own chatlog is only ever read for that user. */
    initialQuery?: string;
}

/**
 * Keeps the rows a moderator is looking for, and the room heading above each surviving
 * group. Filtering the flat list on its own would leave headings for rooms that matched
 * nothing, so a heading is only emitted once something under it survives.
 */
export const filterChatlogRecords = (records: ChatlogRecord[], query: string): ChatlogRecord[] => {
    const needle = query.trim().toLowerCase();

    if (!needle.length) return records;

    const results: ChatlogRecord[] = [];
    let pendingRoom: ChatlogRecord = null;

    for (const record of records) {
        if (record.isRoomInfo) {
            pendingRoom = record;
            continue;
        }

        const matches =
            (record.message ?? '').toLowerCase().includes(needle) ||
            (record.username ?? '').toLowerCase().includes(needle);

        if (!matches) continue;

        if (pendingRoom) {
            results.push(pendingRoom);
            pendingRoom = null;
        }

        results.push(record);
    }

    return results;
};

export const ChatlogView: FC<ChatlogViewProps> = (props) => {
    const { records = null, initialQuery = '' } = props;
    const { openRoomInfo = null } = useModTools();
    const [query, setQuery] = useState(initialQuery);

    const allRecords = useMemo(() => {
        const results: ChatlogRecord[] = [];

        records.forEach((record) => {
            results.push({
                isRoomInfo: true,
                roomId: record.roomId,
                roomName: record.roomName
            });

            record.chatlog.forEach((chatlog) => {
                results.push({
                    timestamp: chatlog.timestamp,
                    habboId: chatlog.userId,
                    username: chatlog.userName,
                    hasHighlighting: chatlog.hasHighlighting,
                    message: chatlog.message,
                    isRoomInfo: false
                });
            });
        });

        return results;
    }, [records]);

    const totalMessages = useMemo(() => allRecords.filter((r) => !r.isRoomInfo).length, [allRecords]);

    const visibleRecords = useMemo(() => filterChatlogRecords(allRecords, query), [allRecords, query]);

    const matchCount = useMemo(() => visibleRecords.filter((r) => !r.isRoomInfo).length, [visibleRecords]);
    const isFiltering = query.trim().length > 0;

    // The match is what the moderator is looking for; the rest is context.
    const highlight = (text: string) => {
        const needle = query.trim();

        if (!needle.length || !text) return text;

        const parts = text.split(new RegExp(`(${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));

        return parts.map((part, index) =>
            part.toLowerCase() === needle.toLowerCase()
                ? <mark key={index} className="nitro-mod-tools__mark">{part}</mark>
                : <Fragment key={index}>{part}</Fragment>
        );
    };

    const RoomInfo = (props: { roomId: number; roomName: string }) => (
        <div className="nitro-mod-tools__hero nitro-mod-tools__hero--info nitro-mod-tools__room-heading">
            <span className="nitro-mod-tools__hero-icon">
                <FaDoorOpen size={12} />
            </span>
            <div className="nitro-mod-tools__hero-copy">
                <span className="nitro-mod-tools__hero-title">{props.roomName}</span>
            </div>
            <div className="nitro-mod-tools__room-heading-actions">
                <button type="button" className="nitro-mod-tools__mini-action" onClick={() => TryVisitRoom(props.roomId)}>
                    <FaSignInAlt size={10} /> {LocalizeText('modtools.chatlog.visit')}
                </button>
                <button type="button" className="nitro-mod-tools__mini-action" onClick={() => openRoomInfo(props.roomId)}>
                    <FaTools size={10} /> {LocalizeText('modtools.chatlog.tools')}
                </button>
            </div>
        </div>
    );

    const isEmpty = !records || records.length === 0 || totalMessages === 0;

    return (
        <Column fit gap={0} overflow="hidden">
            <div className="nitro-mod-tools__search-bar">
                <div className="nitro-mod-tools__search">
                    <input
                        type="text"
                        value={query}
                        placeholder={LocalizeText('generic.search')}
                        onChange={(event) => setQuery(event.target.value)}
                    />
                    {isFiltering && <button
                        className="nitro-mod-tools__search-clear"
                        type="button"
                        title={LocalizeText('generic.cancel')}
                        onClick={() => setQuery('')}
                    >
                        <FaTimes size={9} />
                    </button>}
                </div>
                <span className="nitro-mod-tools__search-tally">
                    {isFiltering ? `${matchCount}/${totalMessages}` : totalMessages}
                    <FaSearch size={9} />
                </span>
            </div>
            <div className="nitro-mod-tools__table">
                {/* Column headers */}
                <div className="nitro-mod-tools__table-head nitro-mod-tools__table--chatlog">
                    <div>{LocalizeText('modtools.chatlog.column.time')}</div>
                    <div>{LocalizeText('modtools.chatlog.column.user')}</div>
                    <div>{LocalizeText('modtools.chatlog.column.message')}</div>
                </div>
                {!isEmpty && isFiltering && !matchCount ? (
                    <div className="nitro-mod-tools__empty">
                        <FaSearch size={20} />
                        <span>{LocalizeText('generic.no_results_found')}</span>
                    </div>
                ) : isEmpty ? (
                    <div className="nitro-mod-tools__empty">
                        <FaCommentDots size={22} />
                        <span>{LocalizeText('modtools.chatlog.empty')}</span>
                    </div>
                ) : (
                    <InfiniteScroll
                        rowRender={(row: ChatlogRecord) => {
                            if (row.isRoomInfo) return <RoomInfo roomId={row.roomId} roomName={row.roomName} />;

                            return (
                                <div
                                    className={`nitro-mod-tools__table-row nitro-mod-tools__table--chatlog${row.hasHighlighting ? ' nitro-mod-tools__table-row--highlight' : ''}`}
                                >
                                    <span className="nitro-mod-tools__cell-time">{row.timestamp}</span>
                                    <button
                                        type="button"
                                        className="nitro-mod-tools__link"
                                        onClick={() => CreateLinkEvent(`mod-tools/open-user-info/${row.habboId}`)}
                                    >
                                        <span>{highlight(row.username)}</span>
                                    </button>
                                    <span className="nitro-mod-tools__cell-text">{highlight(row.message)}</span>
                                </div>
                            );
                        }}
                        rows={visibleRecords}
                    />
                )}
            </div>
        </Column>
    );
};
